/**
 * ECOFLOR 2027 — Standalone Web App for Pocket Guide Q&A + January Slide Uploads
 * ==============================================================================
 * 100% ISOLATED FROM REGISTRATION FORM & ACCEPTANCE EMAILS:
 *   - Does NOT touch the Google Form or form triggers.
 *   - Does NOT modify Status, Final_format, Session_ID, Order, or Committee_Reviews.
 *   - Cannot re-send acceptance emails.
 *   - ONLY handles:
 *       1. Pocket Guide "Message Speaker" private email relay (`messageSpeaker`)
 *       2. Pocket Guide "Email My Schedule & Notes to Myself" (`emailMyNotes`)
 *       3. January Speaker Slide Upload + Google Drive session auto-filing (`uploadSlides`, `lookupTalk`, `listTalks`)
 *
 * HOW TO DEPLOY (takes 1 minute):
 *   1. Go to https://script.google.com (ideally logged in as `stencj@natur.cuni.cz`
 *      for the 1,500 emails/day quota; if CUNI blocks "Anyone / Kdokoliv" access,
 *      create this new project under `jakubstenc@gmail.com` instead).
 *   2. Click "New project" (Nový projekt), name it "ECOFLOR 2027 Pocket & Slides".
 *   3. Paste this entire file, press Ctrl+S.
 *   4. In the top dropdown, select `authorizeAndSetupFolders` and click Run (Spustit)
 *      once to approve permissions and pre-create the 8 Google Drive session folders.
 *   5. Click Deploy (Nasadit) → New deployment (Nové nasazení) → Web app (Webová aplikace):
 *        - Execute as (Spustit jako): Me (Já)
 *        - Who has access (Kdo má přístup): Anyone (Kdokoliv)   <-- works for everyone without login!
 *   6. Copy the resulting `https://script.google.com/macros/s/.../exec` URL and
 *      send it in chat so we put it into `pocket.qmd` and `slides.html`.
 */

const APP_CONFIG = {
  spreadsheetId: '1Bteqfwar_brI1vX9S5TOdTiFa-sOn9uMuxG4dkG8Bco',
  organiserReplyTo: 'ecoflor2027@googlegroups.com',
  websiteUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/',
  uploadPageUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/slides.html',
  rootFolderName: 'ECOFLOR 2027 – Presentations',
  archiveFolderName: '_archive_older_versions',
  deadlineLabel: 'Tuesday 2 February 2027 (23:59 CET)',
  allowedExtensions: ['pdf', 'pptx', 'ppt', 'ppsx', 'key'],
  slideColumns: [
    'Recording_consent',
    'Has_audio_video',
    'Slide_filename',
    'Slide_file_url',
    'Slides_uploaded_at',
    'Speaker_slide_notes',
  ],
};

const PLENARY_SPEAKERS = {
  'PLENARY-1': {
    Submission_ID: 'PLENARY-1',
    First_name: 'Robert',
    Last_name: 'Tropek',
    Display_name: 'doc. Robert Tropek',
    Email: 'robert.tropek@natur.cuni.cz',
    Final_format: 'Opening Plenary Lecture',
    Title: 'Geographic patterns in plant–pollinator interactions: from mountain slopes to the globe',
  },
  'PLENARY-2': {
    Submission_ID: 'PLENARY-2',
    First_name: 'Katherine',
    Last_name: 'Baldock',
    Display_name: 'Dr Katherine Baldock',
    Email: 'k.baldock@northumbria.ac.uk',
    Final_format: 'Evening Plenary Lecture',
    Title: 'Managing urban greenspaces for pollinators and people: a network approach',
  },
};

/** Run once in the editor to approve permissions & create the 8 Google Drive session folders. */
function authorizeAndSetupFolders() {
  const ss = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  const sessions = sheetToObjects_(ss.getSheetByName('Sessions'));
  const root = getOrCreateSlidesRootFolder_();
  let created = 0;
  sessions.forEach(s => {
    if (String(s.Type || '').trim() === 'Poster') return;
    const f = getOrCreateSessionFolder_(root, s);
    Logger.log('Ready: ' + f.getName() + ' → ' + f.getUrl());
    created++;
  });
  ensureSlideTrackingColumns_(ss.getSheetByName('Submissions'));
  Logger.log('Done! ' + created + ' session folders ready in Drive: ' + root.getUrl() +
    ' | Remaining daily email quota: ' + MailApp.getRemainingDailyQuota());
}

// ── WEB APP ENTRY POINTS ─────────────────────────────────────────────────────

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).trim() : 'listTalks';
    const ss = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
    const subSheet = ss.getSheetByName('Submissions');
    const sessSheet = ss.getSheetByName('Sessions');

    if (action === 'lookupTalk') {
      const rawId = (e && e.parameter && e.parameter.id) ? String(e.parameter.id).trim() : '';
      return jsonResponse_(handleLookupTalk_(subSheet, sessSheet, rawId));
    }
    if (action === 'listTalks') {
      return jsonResponse_(handleListTalks_(subSheet, sessSheet));
    }
    return jsonResponse_({ ok: true, status: 'ECOFLOR 2027 Pocket & Slides endpoint active' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(body.action || '').trim();
    const ss = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);

    if (action === 'messageSpeaker') {
      return jsonResponse_(handleMessageSpeaker_(ss, body));
    }
    if (action === 'emailMyNotes') {
      return jsonResponse_(handleEmailMyNotes_(body));
    }
    if (action === 'uploadSlides') {
      return jsonResponse_(handleSlideUpload_(ss, body));
    }
    return jsonResponse_({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// ── 1. POCKET GUIDE: MESSAGE SPEAKER & EMAIL MY NOTES ────────────────────────

function handleMessageSpeaker_(ss, body) {
  if (body && String(body.Website_hp || '').trim() !== '') return { ok: true };

  const rawId = String(body.Submission_ID || '').trim().toUpperCase();
  const senderName = cleanLine_(body.Sender_name || '');
  const senderEmail = String(body.Sender_email || '').trim();
  const messageRaw = String(body.Message || '').replace(/\r\n?/g, '\n').trim();
  const sendCopy = Boolean(body.Send_copy);

  if (!rawId) throw new Error('Missing contribution ID.');
  if (senderName.length < 2 || senderName.length > 100) {
    throw new Error('Please enter your name (2–100 characters).');
  }
  if (!isValidEmail_(senderEmail)) {
    throw new Error('Please enter a valid email address so the speaker can reply to you.');
  }
  if (messageRaw.length < 2) {
    throw new Error('Please write a question or note (at least 2 characters).');
  }
  if (messageRaw.length > 3000) {
    throw new Error('Message is too long (maximum 3,000 characters).');
  }

  let target = null;
  if (PLENARY_SPEAKERS[rawId]) {
    target = PLENARY_SPEAKERS[rawId];
  } else {
    const subId = normalizeSubmissionId_(rawId);
    const submissions = sheetToObjects_(ss.getSheetByName('Submissions'));
    const row = submissions.find(r => String(r.Submission_ID || '').trim().toUpperCase() === subId);
    if (!row || row.Status !== 'Accepted' || ['Oral', 'Rising Star', 'Poster'].indexOf(String(row.Final_format || '').trim()) < 0) {
      throw new Error('Contribution "' + rawId + '" was not found among accepted presentations.');
    }
    if (!row.Email) {
      throw new Error('No contact email is registered for this presentation.');
    }
    target = {
      Submission_ID: subId,
      First_name: row.First_name,
      Last_name: row.Last_name,
      Display_name: [row.First_name, row.Last_name].filter(Boolean).join(' '),
      Email: row.Email,
      Final_format: row.Final_format === 'Poster'
        ? 'Poster presentation'
        : (row.Final_format === 'Rising Star' ? 'Rising Stars talk' : 'Oral presentation'),
      Title: row.Title,
    };
  }

  const emailKey = senderEmail.toLowerCase();
  checkRateLimit_('pk_msg_hr_' + emailKey, 15, 'pk_msg_dup_' + emailKey + '_' + target.Submission_ID);

  if (MailApp.getRemainingDailyQuota() <= 5) {
    throw new Error('The conference email relay has reached its daily quota. Please try again tomorrow or speak with the presenter on-site.');
  }

  const cleanTitleText = formatTitleText_(target.Title);
  const cleanTitleHtml = formatTitleHtml_(target.Title);
  const msgHtml = escapeHtml_(messageRaw).replace(/\n/g, '<br>');

  const subjectToSpeaker = 'ECOFLOR 2027 – Question/Note from ' + senderName + ' (' + target.Submission_ID + ')';
  const htmlToSpeaker =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14.5px;line-height:1.55;color:#1A2B2B;max-width:640px;">' +
    '<p>Dear ' + escapeHtml_(target.First_name) + ',</p>' +
    '<p><strong>' + escapeHtml_(senderName) + '</strong> (<a href="mailto:' + escapeHtml_(senderEmail) + '" style="color:#2A8A8A;">' + escapeHtml_(senderEmail) + '</a>) ' +
    'sent you a question / note via the <strong>ECOFLOR 2027 Pocket Guide</strong> regarding your ' + escapeHtml_(target.Final_format) + ':<br>' +
    '<em>“' + cleanTitleHtml + '”</em> (' + escapeHtml_(target.Submission_ID) + '):</p>' +
    '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:13px 16px;margin:16px 0;">' +
    msgHtml +
    '</div>' +
    '<p style="font-size:13.5px;color:#3E5252;">💡 <strong>To answer ' + escapeHtml_(senderName) + ' directly</strong>, simply click <strong>Reply</strong> on this email (replies go straight to <code>' + escapeHtml_(senderEmail) + '</code>).</p>' +
    '<hr style="border:none;border-top:1px solid #D5E2E2;margin:20px 0 10px;">' +
    '<div style="font-size:12px;color:#5A6E6E;">Sent via the <a href="' + APP_CONFIG.websiteUrl + 'pocket.html" style="color:#2A8A8A;">ECOFLOR 2027 Pocket Guide</a> · 3–6 February 2027, Prague</div>' +
    '</div>';

  const textToSpeaker = [
    'Dear ' + target.First_name + ',',
    '',
    senderName + ' (' + senderEmail + ') sent you a question / note via the ECOFLOR 2027 Pocket Guide regarding your ' + target.Final_format + ':',
    '"' + cleanTitleText + '" (' + target.Submission_ID + ')',
    '',
    '------------------------------------------------------------------------',
    messageRaw,
    '------------------------------------------------------------------------',
    '',
    'To answer ' + senderName + ' directly, simply hit Reply on this email (Reply-To is set to ' + senderEmail + ').',
    '',
    '-- ECOFLOR 2027 Pocket Guide (' + APP_CONFIG.websiteUrl + 'pocket.html)',
  ].join('\n');

  MailApp.sendEmail({
    to: target.Email,
    replyTo: senderEmail,
    name: senderName + ' (via ECOFLOR 2027)',
    subject: subjectToSpeaker,
    body: textToSpeaker,
    htmlBody: htmlToSpeaker,
  });

  if (sendCopy && MailApp.getRemainingDailyQuota() > 5) {
    MailApp.sendEmail({
      to: senderEmail,
      replyTo: APP_CONFIG.organiserReplyTo,
      name: 'ECOFLOR 2027 Pocket Guide',
      subject: 'Copy of your ECOFLOR 2027 message to ' + target.Display_name + ' (' + target.Submission_ID + ')',
      body: [
        'Hi ' + senderName + ',',
        '',
        'Here is a copy of the message you sent to ' + target.Display_name + ' regarding "' + cleanTitleText + '" (' + target.Submission_ID + '):',
        '',
        '------------------------------------------------------------------------',
        messageRaw,
        '------------------------------------------------------------------------',
        '',
        'Your email address (' + senderEmail + ') was included as the Reply-To address so ' + target.First_name + ' can reply to you directly.',
        '',
        '-- ECOFLOR 2027 Pocket Guide',
      ].join('\n'),
    });
  }

  return {
    ok: true,
    Speaker: target.Display_name,
    Submission_ID: target.Submission_ID,
    Copy_sent: sendCopy,
  };
}

function handleEmailMyNotes_(body) {
  if (body && String(body.Website_hp || '').trim() !== '') return { ok: true };
  const recipientEmail = String(body.Recipient_email || '').trim();
  const notesText = String(body.Notes_text || '').replace(/\r\n?/g, '\n').trim();

  if (!isValidEmail_(recipientEmail)) throw new Error('Please enter a valid email address.');
  if (!notesText) throw new Error('You do not have any saved talks or personal notes to export yet.');
  if (notesText.length > 40000) throw new Error('Notes export exceeds maximum email size — please use Download .txt / Copy instead.');

  checkRateLimit_('pk_notes_hr_' + recipientEmail.toLowerCase(), 5, '');
  if (MailApp.getRemainingDailyQuota() <= 5) {
    throw new Error('Daily email quota reached — please use the Copy or Download button right next to Email.');
  }

  MailApp.sendEmail({
    to: recipientEmail,
    replyTo: APP_CONFIG.organiserReplyTo,
    name: 'ECOFLOR 2027 Pocket Guide',
    subject: 'My ECOFLOR 2027 Saved Schedule & Personal Notes',
    body: notesText,
  });

  return { ok: true };
}

// ── 2. JANUARY SLIDE UPLOAD, DRIVE AUTO-FILING & AV CHECKLIST ───────────────

function computeTalkSchedule_(submissions, sessions) {
  const sessionsById = {};
  sessions.forEach(s => { sessionsById[String(s.Session_ID || '').trim()] = s; });

  const talks = submissions.filter(r =>
    String(r.Status || '').trim() === 'Accepted' &&
    (String(r.Final_format || '').trim() === 'Oral' || String(r.Final_format || '').trim() === 'Rising Star')
  );

  const bySession = {};
  talks.forEach(t => {
    const sid = String(t.Session_ID || '').trim() || '0';
    if (!bySession[sid]) bySession[sid] = [];
    bySession[sid].push(t);
  });

  const scheduleBySubId = {};
  Object.keys(bySession).sort((a, b) => Number(a) - Number(b)).forEach(sid => {
    const sess = sessionsById[sid] || { Session_ID: sid, Session_Name: 'Session ' + sid, Day: '', Start_time: '09:00', Slot_minutes: '12' };
    const defaultSlot = Number(sess.Slot_minutes) || 12;
    const m = String(sess.Start_time || '').trim().match(/^(\d{1,2}):(\d{2})/);
    let cursorMin = m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : 9 * 60;

    const list = bySession[sid].slice().sort((a, b) => {
      const rsA = String(a.Final_format).trim() === 'Rising Star' ? 0 : 1;
      const rsB = String(b.Final_format).trim() === 'Rising Star' ? 0 : 1;
      if (rsA !== rsB) return rsA - rsB;
      const ordA = a.Order !== '' && !isNaN(Number(a.Order)) ? Number(a.Order) : 9999;
      const ordB = b.Order !== '' && !isNaN(Number(b.Order)) ? Number(b.Order) : 9999;
      if (ordA !== ordB) return ordA - ordB;
      return String(a.Submission_ID).localeCompare(String(b.Submission_ID));
    });

    list.forEach((t, idx) => {
      const dur = String(t.Final_format).trim() === 'Rising Star' ? 20 : defaultSlot;
      const startMin = cursorMin;
      const endMin = cursorMin + dur;
      cursorMin = endMin;
      const fmtMin = (tot, sep) => String(Math.floor(tot / 60)).padStart(2, '0') + (sep || '') + String(tot % 60).padStart(2, '0');
      scheduleBySubId[String(t.Submission_ID).trim()] = {
        Submission_ID: String(t.Submission_ID).trim(),
        Slot_pos: idx + 1,
        Slot_label: String(idx + 1).padStart(2, '0'),
        Duration_min: dur,
        Start_HHMM: fmtMin(startMin, ''),
        Time_range: fmtMin(startMin, ':') + '–' + fmtMin(endMin, ':'),
        Session_ID: sid,
        Session_Name: sess.Session_Name || ('Session ' + sid),
        Day: sess.Day || '',
        Chair: sess.Chair || '',
      };
    });
  });

  return { sessionsById: sessionsById, scheduleBySubId: scheduleBySubId };
}

function toPublicTalkRecord_(r, sched) {
  return {
    Submission_ID: String(r.Submission_ID || '').trim(),
    First_name: String(r.First_name || '').trim(),
    Last_name: String(r.Last_name || '').trim(),
    Affiliation: String(r.Affiliation || '').trim(),
    Title: String(r.Title || '').trim(),
    Final_format: String(r.Final_format || '').trim(),
    Session_ID: sched ? sched.Session_ID : String(r.Session_ID || '').trim(),
    Session_Name: sched ? sched.Session_Name : '',
    Day: sched ? sched.Day : '',
    Chair: sched ? sched.Chair : '',
    Slot_pos: sched ? sched.Slot_pos : 99,
    Slot_label: sched ? sched.Slot_label : '99',
    Start_HHMM: sched ? sched.Start_HHMM : '',
    Time_range: sched ? sched.Time_range : '',
    Duration_min: sched ? sched.Duration_min : 12,
    Recording_consent: String(r.Recording_consent || '').trim(),
    Has_audio_video: String(r.Has_audio_video || '').trim(),
    Slide_filename: String(r.Slide_filename || '').trim(),
    Slide_file_url: String(r.Slide_file_url || '').trim(),
    Slides_uploaded_at: String(r.Slides_uploaded_at || '').trim(),
    Speaker_slide_notes: String(r.Speaker_slide_notes || '').trim(),
  };
}

function handleLookupTalk_(subSheet, sessSheet, rawId) {
  const subId = normalizeSubmissionId_(rawId);
  if (!subId) return { ok: false, error: 'Please enter your Submission ID (e.g. EF27-042).' };
  const submissions = sheetToObjects_(subSheet);
  const sessions = sheetToObjects_(sessSheet);
  const row = submissions.find(r => String(r.Submission_ID || '').trim().toUpperCase() === subId);
  if (!row) return { ok: false, error: 'No registration found with ID "' + subId + '".' };
  if (row.Status === 'Withdrawn' || row.Status === 'Rejected') {
    return { ok: false, error: 'Registration ' + subId + ' is marked as ' + row.Status + '.' };
  }
  const fmt = String(row.Final_format || '').trim();
  if (row.Status !== 'Accepted' || (fmt !== 'Oral' && fmt !== 'Rising Star')) {
    const label = fmt === 'Poster' ? 'a Poster presentation (printed A0 portrait brought on-site)' : 'attending without an oral presentation';
    return { ok: false, error: subId + ' (' + row.First_name + ' ' + row.Last_name + ') is registered as ' + label + '.' };
  }
  const { scheduleBySubId } = computeTalkSchedule_(submissions, sessions);
  return { ok: true, talk: toPublicTalkRecord_(row, scheduleBySubId[subId]) };
}

function handleListTalks_(subSheet, sessSheet) {
  const submissions = sheetToObjects_(subSheet);
  const sessions = sheetToObjects_(sessSheet);
  const { scheduleBySubId } = computeTalkSchedule_(submissions, sessions);
  const oralSessions = sessions.filter(s => String(s.Type || '').trim() !== 'Poster').sort((a, b) => Number(a.Session_ID) - Number(b.Session_ID));
  const talks = submissions
    .filter(r => String(r.Status || '').trim() === 'Accepted' && (String(r.Final_format || '').trim() === 'Oral' || String(r.Final_format || '').trim() === 'Rising Star'))
    .map(r => toPublicTalkRecord_(r, scheduleBySubId[String(r.Submission_ID || '').trim()]))
    .sort((a, b) => Number(a.Session_ID) !== Number(b.Session_ID) ? Number(a.Session_ID) - Number(b.Session_ID) : Number(a.Slot_pos) - Number(b.Slot_pos));
  return {
    ok: true,
    sessions: oralSessions,
    talks: talks,
    rootFolderUrl: getSlidesRootFolderUrlIfExists_(),
    deadline: APP_CONFIG.deadlineLabel,
    updatedAt: new Date().toISOString(),
  };
}

function handleSlideUpload_(ss, body) {
  const subId = normalizeSubmissionId_(body.Submission_ID);
  if (!subId) throw new Error('Submission_ID is required.');
  const recConsent = String(body.Recording_consent || '').trim().toUpperCase();
  if (recConsent !== 'YES' && recConsent !== 'NO') throw new Error('Please choose whether your talk may be recorded (YES or NO).');

  const hasAudioVideo = Boolean(body.Has_audio_video);
  const speakerNotes = cleanLine_(body.Speaker_notes || '');
  const externalUrl = String(body.External_url || '').trim();
  const fileBase64 = String(body.File_base64 || '').trim();
  const origName = String(body.File_name || '').trim();

  if (!fileBase64 && !externalUrl) throw new Error('Please select a .pdf or .pptx file (or paste a cloud link for files > 35 MB).');
  if (externalUrl && !/^https?:\/\/\S+/i.test(externalUrl)) throw new Error('External link must start with https:// or http://.');

  const subSheet = ss.getSheetByName('Submissions');
  const sessSheet = ss.getSheetByName('Sessions');
  const data = subSheet.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h).trim());
  const idColIdx = headers.indexOf('Submission_ID');

  let targetRowNum = -1, rowObj = null;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][idColIdx]).trim().toUpperCase() === subId) {
      targetRowNum = i + 1;
      rowObj = {};
      headers.forEach((h, c) => { rowObj[h] = String(data[i][c] || '').trim(); });
      break;
    }
  }
  if (targetRowNum < 0 || !rowObj) throw new Error('Submission ID "' + subId + '" was not found.');
  const fmt = String(rowObj.Final_format || '').trim();
  if (rowObj.Status !== 'Accepted' || (fmt !== 'Oral' && fmt !== 'Rising Star')) {
    throw new Error('Submission ' + subId + ' is not scheduled as an Oral or Rising Stars presentation.');
  }

  const { sessionsById, scheduleBySubId } = computeTalkSchedule_(sheetToObjects_(subSheet), sheetToObjects_(sessSheet));
  const sched = scheduleBySubId[subId] || { Slot_label: '99', Start_HHMM: '0000', Time_range: '', Session_ID: String(rowObj.Session_ID || '0').trim(), Session_Name: 'Session', Day: '' };
  const sess = sessionsById[sched.Session_ID] || { Session_ID: sched.Session_ID, Session_Name: sched.Session_Name, Day: sched.Day, Start_time: '09:00' };

  const recTag = recConsent === 'YES' ? 'REC-YES' : 'NO-REC';
  const avTag = hasAudioVideo ? '_AUDIO-VIDEO' : '';
  const basePrefix = sched.Slot_label + '_' + (sched.Start_HHMM || '0000') + '_' + asciiSlug_(rowObj.Last_name) + '_' + recTag + avTag;

  const rootFolder = getOrCreateSlidesRootFolder_();
  const sessionFolder = getOrCreateSessionFolder_(rootFolder, sess);
  const archivedCount = archiveExistingSpeakerFiles_(sessionFolder, subId);

  let savedFilename = '', savedFileUrl = '';
  if (fileBase64) {
    const extMatch = origName.match(/\.([A-Za-z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : '';
    if (APP_CONFIG.allowedExtensions.indexOf(ext) < 0) throw new Error('Unsupported extension ".' + ext + '". Please upload .pdf or .pptx.');
    savedFilename = basePrefix + '_' + subId + '.' + ext;
    const blob = Utilities.newBlob(Utilities.base64Decode(fileBase64), String(body.Mime_type || '').trim() || MimeType.OCTET_STREAM, savedFilename);
    savedFileUrl = sessionFolder.createFile(blob).getUrl();
  } else {
    savedFilename = basePrefix + '_EXTERNAL-LINK_' + subId + '.txt';
    sessionFolder.createFile(savedFilename, [
      'Submission ID: ' + subId,
      'Speaker: ' + rowObj.First_name + ' ' + rowObj.Last_name,
      'Title: ' + rowObj.Title,
      'Recording: ' + recConsent,
      'Audio/Video: ' + (hasAudioVideo ? 'Yes' : 'No'),
      'Notes: ' + (speakerNotes || 'None'),
      'Download link: ' + externalUrl,
    ].join('\n'), MimeType.PLAIN_TEXT);
    savedFileUrl = externalUrl;
  }

  const colMap = ensureSlideTrackingColumns_(subSheet);
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  subSheet.getRange(targetRowNum, colMap.Recording_consent).setValue(recConsent);
  subSheet.getRange(targetRowNum, colMap.Has_audio_video).setValue(hasAudioVideo ? 'Yes' : 'No');
  subSheet.getRange(targetRowNum, colMap.Slide_filename).setValue(savedFilename);
  subSheet.getRange(targetRowNum, colMap.Slide_file_url).setValue(savedFileUrl);
  subSheet.getRange(targetRowNum, colMap.Slides_uploaded_at).setValue(stamp);
  subSheet.getRange(targetRowNum, colMap.Speaker_slide_notes).setValue(speakerNotes);
  SpreadsheetApp.flush();

  try {
    if (rowObj.Email && MailApp.getRemainingDailyQuota() > 5) {
      MailApp.sendEmail({
        to: rowObj.Email,
        replyTo: APP_CONFIG.organiserReplyTo,
        name: 'ECOFLOR 2027',
        subject: 'ECOFLOR 2027 – Presentation received (' + subId + ')',
        body: [
          'Dear ' + rowObj.First_name + ',',
          '',
          'Thank you! Your presentation for ECOFLOR 2027 has been received' + (archivedCount > 0 ? ' (replacing your previous upload).' : '.'),
          '  Filed as:             ' + savedFilename,
          '  Session:              Session ' + sched.Session_ID + ': ' + sched.Session_Name + ' (' + sched.Day + ', ' + sched.Time_range + ')',
          '  Recording permission: ' + (recConsent === 'YES' ? 'YES – recording permitted' : 'NO – talk will NOT be recorded'),
          '',
          'You can upload a revised file anytime before ' + APP_CONFIG.deadlineLabel + ':',
          APP_CONFIG.uploadPageUrl + '?id=' + encodeURIComponent(subId),
          '',
          'Best wishes,',
          'The ECOFLOR 2027 Organising Team',
        ].join('\n'),
      });
    }
  } catch (_) {}

  return {
    ok: true,
    Submission_ID: subId,
    Slide_filename: savedFilename,
    Recording_consent: recConsent,
    Has_audio_video: hasAudioVideo ? 'Yes' : 'No',
    Slides_uploaded_at: stamp,
    Replaced_previous: archivedCount > 0,
    Session_folder: sessionFolder.getName(),
  };
}

// ── SHARED HELPERS ───────────────────────────────────────────────────────────

function sheetToObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getDisplayValues();
  const headers = values[0];
  return values.slice(1).filter(r => r.some(c => String(c).trim() !== '')).map(r => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = r[i]; });
    return obj;
  });
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function cleanLine_(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function isValidEmail_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }
function escapeHtml_(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function formatTitleHtml_(t) { return escapeHtml_(t).replace(/_([^_]+)_/g, '<i>$1</i>'); }
function formatTitleText_(t) { return String(t || '').replace(/_([^_]+)_/g, '$1'); }

function normalizeSubmissionId_(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (/^EF27-\d+$/.test(s)) return 'EF27-' + s.split('-')[1].padStart(3, '0');
  if (/^\d+$/.test(s)) return 'EF27-' + s.padStart(3, '0');
  return s;
}

function asciiSlug_(str) {
  const s = String(str || '').normalize ? String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '') : String(str || '');
  return s.replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'Speaker';
}

function checkRateLimit_(bucketKey, maxPerHour, dupKey) {
  try {
    const cache = CacheService.getScriptCache();
    if (!cache) return;
    if (dupKey && cache.get(dupKey)) throw new Error('This message was just sent — please wait a minute before sending another message to the same speaker.');
    const cur = Number(cache.get(bucketKey) || '0');
    if (cur >= maxPerHour) throw new Error('Hourly message limit reached for this email address. Please try again later.');
    cache.put(bucketKey, String(cur + 1), 3600);
    if (dupKey) cache.put(dupKey, '1', 60);
  } catch (err) {
    if (String(err.message || err).indexOf('limit') >= 0 || String(err.message || err).indexOf('just sent') >= 0) throw err;
  }
}

function ensureSlideTrackingColumns_(subSheet) {
  const lastCol = subSheet.getLastColumn();
  const headers = lastCol > 0 ? subSheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h).trim()) : [];
  const colMap = {};
  headers.forEach((h, idx) => { colMap[h] = idx + 1; });
  APP_CONFIG.slideColumns.forEach(colName => {
    if (!colMap[colName]) {
      const nextCol = headers.length + 1;
      subSheet.getRange(1, nextCol).setValue(colName).setFontWeight('bold').setBackground('#E0A030');
      headers.push(colName);
      colMap[colName] = nextCol;
    }
  });
  return colMap;
}

function getSlidesRootFolderUrlIfExists_() {
  try {
    const id = PropertiesService.getScriptProperties().getProperty('SLIDES_ROOT_FOLDER_ID');
    if (!id) return '';
    const f = DriveApp.getFolderById(id);
    return f && !f.isTrashed() ? f.getUrl() : '';
  } catch (_) { return ''; }
}

function getOrCreateSlidesRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('SLIDES_ROOT_FOLDER_ID');
  if (savedId) {
    try { const ex = DriveApp.getFolderById(savedId); if (!ex.isTrashed()) return ex; } catch (_) {}
  }
  const iter = DriveApp.getFoldersByName(APP_CONFIG.rootFolderName);
  if (iter.hasNext()) { const f = iter.next(); props.setProperty('SLIDES_ROOT_FOLDER_ID', f.getId()); return f; }
  const created = DriveApp.createFolder(APP_CONFIG.rootFolderName);
  props.setProperty('SLIDES_ROOT_FOLDER_ID', created.getId());
  return created;
}

function getOrCreateSessionFolder_(rootFolder, sess) {
  const sid = String(sess.Session_ID || '0').trim();
  const prefix = 'Session ' + sid + ' - ';
  const all = rootFolder.getFolders();
  while (all.hasNext()) {
    const f = all.next();
    if (!f.isTrashed() && f.getName().indexOf(prefix) === 0) return f;
  }
  const dayShort = /friday/i.test(String(sess.Day || '')) ? 'Fri' : (/thursday/i.test(String(sess.Day || '')) ? 'Thu' : String(sess.Day || '').slice(0, 3));
  const timeClean = String(sess.Start_time || '').trim().replace(':', 'h').padStart(5, '0');
  const titleClean = String(sess.Session_Name || ('Session ' + sid)).replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim();
  return rootFolder.createFolder(['Session ' + sid, dayShort + ' ' + timeClean, titleClean].filter(Boolean).join(' - '));
}

function archiveExistingSpeakerFiles_(sessionFolder, subId) {
  const marker = '_' + subId + '.';
  const files = sessionFolder.getFiles();
  const toArchive = [];
  while (files.hasNext()) {
    const file = files.next();
    if (!file.isTrashed() && file.getName().indexOf(marker) >= 0) toArchive.push(file);
  }
  if (!toArchive.length) return 0;
  const iter = sessionFolder.getFoldersByName(APP_CONFIG.archiveFolderName);
  const archiveFolder = iter.hasNext() ? iter.next() : sessionFolder.createFolder(APP_CONFIG.archiveFolderName);
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  toArchive.forEach(file => {
    file.setName('REPLACED_' + ts + '__' + file.getName());
    file.moveTo(archiveFolder);
  });
  return toArchive.length;
}

