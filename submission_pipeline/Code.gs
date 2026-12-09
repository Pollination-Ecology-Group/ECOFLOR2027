/**
 * ECOFLOR 2027 — Registration & abstract submission pipeline
 * =============================================================================
 * Google Apps Script. Paste this file into a new project at
 * https://script.google.com, then run `setup()` once (see README.md).
 *
 * What `setup()` creates in your Google Drive:
 *   1. The Google Form (registration + abstract submission).
 *   2. A linked Google Sheet with these tabs:
 *        - "Form Responses 1"  raw form output (Google's own; never edit, it is the backup)
 *        - "Submissions"       one clean row per participant, filled automatically.
 *                              The review columns on the right are for the organisers.
 *        - "Sessions"          session names, day, start time and chair (for the programme)
 *        - "Keyword counts"    live count of keywords, to help build sessions
 *   3. A trigger that copies every new or edited response into "Submissions".
 *
 * The R/Quarto side (R/ecoflor_submissions.R) reads the "Submissions" and
 * "Sessions" tabs, so keep those column names unchanged.
 */

// ── CONFIGURATION ────────────────────────────────────────────────────────────

const CONFIG = {
  formTitle: 'ECOFLOR 2027 – Registration & Abstract Submission',
  sheetTitle: 'ECOFLOR 2027 – Submissions',
  idPrefix: 'EF27-',
  deadline: '20 November 2026',
  maxTitleChars: 200,
  maxAbstractWords: 200,
  // Keyword configuration: 1 primary (required) + up to 2 optional
  primaryKeywords: 1,
  optionalKeywords: 2,
  sendConfirmationEmail: true,
  replyTo: 'ecoflor2027@googlegroups.com',
};

// Up to 15 broad topics, each close to a possible session (cf. ECOFLOR 2026 sessions),
// so that grouping abstracts into sessions is mostly a matter of sorting by Keyword_1.
const KEYWORDS = [
  'Floral evolution & speciation',
  'Breeding systems & reproductive success',
  'Floral traits & plasticity',
  'Floral signals & rewards (scent, colour, nectar)',
  'Pollen transfer & pollination efficiency',
  'Pollinator behaviour & foraging',
  'Communities & plant–pollinator networks',
  'Mountain & alpine ecosystems',
  'Global change (climate, land use, pollution)',
  'Agriculture & applied pollination',
  'Urban ecology',
  'Conservation, restoration & rewilding',
  'Herbivores, microbes & pathogens',
  'Monitoring, citizen science & new methods (AI, imaging)',
  'Theory, modelling & macroecology',
];

const CONTRIBUTION = {
  oral: 'Oral presentation',
  poster: 'Poster',
  either: 'Oral or poster (organisers decide)',
  risingStar: 'Rising Stars talk (longer talk for early-career researchers)',
  none: 'No contribution (attending only)',
};

// Columns filled automatically from the form, in this order. Never type here:
// an author's edit would overwrite it (ask them to use their edit link instead).
const AUTO_HEADERS = [
  'Submission_ID', 'Submitted', 'Last_edited', 'Email',
  'First_name', 'Last_name', 'Affiliation', 'Country', 'Career_stage',
  'Contribution', 'Title', 'Authors', 'Affiliations', 'Abstract', 'Word_count',
  'Keyword_primary', 'Keyword_optional',
  'Workshop', 'Workshop_proposal', 'Excursion', 'Dinner', 'Diet', 'Diet_notes',
  'Invitation_letter', 'Comments', 'Response_ID', 'Edit_URL',
];

// Columns for the organisers. The script never writes into them.
const REVIEW_HEADERS = [
  'Status', 'Final_format', 'Session_ID', 'Order', 'Reviewer', 'Review_notes',
];

const STATUS_VALUES = ['Pending', 'Accepted', 'Rejected', 'Withdrawn'];
const FORMAT_VALUES = ['Oral', 'Rising Star', 'Poster'];

const SESSION_HEADERS = [
  'Session_ID', 'Session_Name', 'Type', 'Day', 'Start_time', 'Slot_minutes', 'Chair',
];

// ── SETUP (run once) ─────────────────────────────────────────────────────────

function setup() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('FORM_ID')) {
    throw new Error('Setup has already been run. Delete the script properties ' +
      '(Project Settings → Script Properties) if you really want a second form.');
  }

  const form = FormApp.create(CONFIG.formTitle);
  const items = buildForm_(form);

  // Set up our tabs first: linking the form adds Google's "Form Responses 1" tab.
  const ss = SpreadsheetApp.create(CONFIG.sheetTitle);
  setupSheets_(ss);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  props.setProperties({
    FORM_ID: form.getId(),
    SHEET_ID: ss.getId(),
    ITEM_MAP: JSON.stringify(items),
  });

  ScriptApp.newTrigger('onFormSubmit').forForm(form).onFormSubmit().create();

  Logger.log('Form (edit):      ' + form.getEditUrl());
  Logger.log('Form (public):    ' + form.getPublishedUrl());
  Logger.log('Spreadsheet:      ' + ss.getUrl());
}

// ── FORM ─────────────────────────────────────────────────────────────────────

/** Builds all questions and returns {key: itemId} so answers are found by ID, not title. */
function buildForm_(form) {
  const items = {};
  const add = (key, item) => { items[key] = item.getId(); return item; };

  form.setDescription(
    'ECOFLOR 2027 – 24th Annual Meeting of the Floral Ecology and Evolution Working Group, ' +
    '3–6 February 2027, Faculty of Science, Charles University, Prague.\n\n' +
    'Participation is free of charge, but registration is mandatory. ' +
    'Deadline for registration and abstracts: ' + CONFIG.deadline + '.\n\n' +
    'One form per participant. Each participant may present one contribution as the main author. ' +
    'After submitting you will get a link to edit your response until the deadline.');
  form.setCollectEmail(true);
  form.setAllowResponseEdits(true);
  form.setProgressBar(true);
  form.setConfirmationMessage(
    'Thank you! Your registration has been received. You will get a confirmation email ' +
    'with a link to edit your response before the deadline.');

  // Page 1 — participant
  form.addSectionHeaderItem().setTitle('About you');
  add('First_name', form.addTextItem().setTitle('First name').setRequired(true));
  add('Last_name', form.addTextItem().setTitle('Last name').setRequired(true));
  add('Affiliation', form.addTextItem().setTitle('Your affiliation')
    .setHelpText('Department, Institution, City, Country — e.g. "Department of Zoology, Faculty of Science, Charles University, Prague, Czech Republic"')
    .setRequired(true));
  add('Country', form.addTextItem().setTitle('Country').setRequired(true));
  add('Career_stage', form.addMultipleChoiceItem().setTitle('Career stage')
    .setHelpText('Students are eligible for the best student presentation award.')
    .setChoiceValues(['Bachelor or Master student', 'PhD student', 'Postdoc',
      'Senior researcher / faculty', 'Other'])
    .setRequired(true));
  const contribution = add('Contribution', form.addMultipleChoiceItem()
    .setTitle('Do you want to present?').setRequired(true));

  // Page 2 — abstract (oral and poster share the same questions → one column each)
  const abstractPage = form.addPageBreakItem().setTitle('Your contribution')
    .setHelpText('Plain text only, in English. Please follow the formats exactly — ' +
      'they are used to typeset the Book of Abstracts automatically.');

  add('Title', form.addTextItem().setTitle('Title')
    .setHelpText('Sentence case, no full stop at the end. Use _underscores_ for species names in italics, e.g. "Pollen limitation in _Primula veris_".')
    .setRequired(true)
    .setValidation(FormApp.createTextValidation()
      .requireTextLengthLessThanOrEqualTo(CONFIG.maxTitleChars)
      .setHelpText('Maximum ' + CONFIG.maxTitleChars + ' characters.')
      .build()));

  add('Authors', form.addParagraphTextItem().setTitle('Authors')
    .setHelpText('All authors in order, separated by semicolons. After each name, the number(s) of their ' +
      'affiliation(s) in brackets. Mark the presenting author with an asterisk *.\n' +
      'Example:  Jana Nováková (1,2)*; John Smith (2); Ana García (3)')
    .setRequired(true)
    .setValidation(FormApp.createParagraphTextValidation()
      .requireTextMatchesPattern(
        '^\\s*[^;()*]+\\(\\s*\\d+(\\s*,\\s*\\d+)*\\s*\\)\\s*\\*?\\s*' +
        '(;\\s*[^;()*]+\\(\\s*\\d+(\\s*,\\s*\\d+)*\\s*\\)\\s*\\*?\\s*)*;?\\s*$')
      .setHelpText('Please use the format:  Name (1,2)*; Name (2)')
      .build()));

  add('Affiliations', form.addParagraphTextItem().setTitle('Affiliations')
    .setHelpText('One affiliation per line, each starting with its number and a full stop.\n' +
      'Example:\n1. Department of Botany, Faculty of Science, Charles University, Prague, Czech Republic\n' +
      '2. Institute of Botany, Czech Academy of Sciences, Průhonice, Czech Republic')
    .setRequired(true)
    .setValidation(FormApp.createParagraphTextValidation()
      .requireTextMatchesPattern('^\\s*\\d+\\.\\s*\\S[^\\n]*(\\n\\s*\\d+\\.\\s*\\S[^\\n]*)*\\s*$')
      .setHelpText('Please put each affiliation on its own line, starting with "1.", "2.", …')
      .build()));

  add('Abstract', form.addParagraphTextItem().setTitle('Abstract')
    .setHelpText('Maximum ' + CONFIG.maxAbstractWords + ' words, plain text, no references or figures. ' +
      'Use _underscores_ for species names in italics.')
    .setRequired(true)
    .setValidation(FormApp.createParagraphTextValidation()
      .requireTextMatchesPattern('^\\s*(\\S+\\s+){0,' + (CONFIG.maxAbstractWords - 1) + '}\\S+\\s*$')
      .setHelpText('The abstract must not exceed ' + CONFIG.maxAbstractWords + ' words.')
      .build()));

  // Primary keyword (required) — for dividing between reviewers
  add('Keyword_primary', form.addMultipleChoiceItem()
    .setTitle('Primary keyword')
    .setHelpText('Choose the ONE keyword that best describes your work. This helps us assign submissions to reviewers and organize main sessions.')
    .setChoiceValues(KEYWORDS.concat('Other'))
    .setRequired(true));

  // Optional keywords (0-2) — for session placement and context
  add('Keyword_optional', form.addCheckboxItem()
    .setTitle('Additional keywords (optional)')
    .setHelpText('Choose 0 to 2 additional keywords if your work spans multiple topics. These help with session placement and finding related work.')
    .setChoiceValues(KEYWORDS)
    .showOtherOption(true)
    .setValidation(FormApp.createCheckboxValidation()
      .requireSelectAtMost(CONFIG.optionalKeywords)
      .setHelpText('Select at most ' + CONFIG.optionalKeywords + ' keywords.')
      .build()));

  // Page 3 — logistics
  const logisticsPage = form.addPageBreakItem().setTitle('Logistics');
  add('Workshop', form.addMultipleChoiceItem().setTitle('Would you like to join a workshop on Wednesday 3 February?')
    .setHelpText('Topics will be announced. This helps us plan capacity.')
    .setChoiceValues(['Yes', 'Maybe', 'No']).setRequired(true));
  add('Workshop_proposal', form.addParagraphTextItem()
    .setTitle('Would you like to run a workshop? (optional)')
    .setHelpText('Workshops take place on Wednesday 3 February. Give a title, a short description, ' +
      'the expected length and the number of participants. We especially welcome skills workshops for ' +
      'early-career researchers.'));
  add('Excursion', form.addMultipleChoiceItem().setTitle('Excursion on Saturday 6 February')
    .setChoiceValues(['Milovice Nature Reserve (European bison)', 'Prague', 'Not attending', 'Not sure yet'])
    .setRequired(true));
  add('Dinner', form.addMultipleChoiceItem().setTitle('Will you attend the conference dinner on Thursday 4 February (20:00)?')
    .setChoiceValues(['Yes', 'No']).setRequired(true));
  add('Diet', form.addMultipleChoiceItem().setTitle('Dietary requirements')
    .setChoiceValues(['No restrictions', 'Vegetarian', 'Vegan'])
    .showOtherOption(true).setRequired(true));
  add('Diet_notes', form.addTextItem().setTitle('Allergies or other food notes (optional)'));
  add('Invitation_letter', form.addMultipleChoiceItem().setTitle('Do you need an invitation letter (e.g. for a visa)?')
    .setChoiceValues(['No', 'Yes']).setRequired(true));
  add('Comments', form.addParagraphTextItem().setTitle('Anything else we should know? (optional)'));
  form.addCheckboxItem().setTitle('Data processing')
    .setChoiceValues(['I agree that my name, affiliation and abstract will be published in the programme ' +
      'and Book of Abstracts, and that my data are used for organising ECOFLOR 2027.'])
    .setRequired(true);

  // Branching: presenters go to the abstract page, everyone else skips it.
  contribution.setChoices([
    contribution.createChoice(CONTRIBUTION.oral, abstractPage),
    contribution.createChoice(CONTRIBUTION.poster, abstractPage),
    contribution.createChoice(CONTRIBUTION.either, abstractPage),
    contribution.createChoice(CONTRIBUTION.risingStar, abstractPage),
    contribution.createChoice(CONTRIBUTION.none, logisticsPage),
  ]);

  return items;
}

// ── SHEETS ───────────────────────────────────────────────────────────────────

function setupSheets_(ss) {
  const sub = ss.getSheets()[0];
  sub.setName('Submissions');
  const headers = AUTO_HEADERS.concat(REVIEW_HEADERS);
  sub.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontWeight('bold').setBackground('#5B9E9E').setFontColor('white');
  sub.getRange(1, AUTO_HEADERS.length + 1, 1, REVIEW_HEADERS.length).setBackground('#E0A030');
  sub.setFrozenRows(1);
  sub.setFrozenColumns(1);

  const col = name => headers.indexOf(name) + 1;
  sub.setColumnWidth(col('Title'), 300);
  sub.setColumnWidth(col('Authors'), 250);
  sub.setColumnWidth(col('Affiliations'), 300);
  sub.setColumnWidth(col('Abstract'), 500);
  sub.setColumnWidth(col('Review_notes'), 250);
  sub.getRange(2, col('Title'), 999, 1).setWrap(true);
  sub.getRange(2, col('Abstract'), 999, 1).setWrap(true);

  const dropdown = values => SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true).setAllowInvalid(false).build();
  sub.getRange(2, col('Status'), 999, 1).setDataValidation(dropdown(STATUS_VALUES));
  sub.getRange(2, col('Final_format'), 999, 1).setDataValidation(dropdown(FORMAT_VALUES));

  const statusRange = sub.getRange(2, 1, 999, headers.length);
  const statusCol = columnLetter_(col('Status'));
  const colour = (value, bg) => SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=$' + statusCol + '2="' + value + '"')
    .setBackground(bg).setRanges([statusRange]).build();
  sub.setConditionalFormatRules([
    colour('Accepted', '#E3F4E3'),
    colour('Rejected', '#F8DEDE'),
    colour('Withdrawn', '#EEEEEE'),
  ]);

  const sessions = ss.insertSheet('Sessions');
  sessions.getRange(1, 1, 1, SESSION_HEADERS.length).setValues([SESSION_HEADERS])
    .setFontWeight('bold').setBackground('#5B9E9E').setFontColor('white');
  sessions.getRange(2, 1, 2, SESSION_HEADERS.length).setValues([
    [1, 'Example session – replace me', 'Oral', 'Thursday 4 February', '09:00', 12, ''],
    [2, 'Poster session', 'Poster', 'Thursday 4 February', '15:00', '', ''],
  ]);
  sessions.getRange(2, 3, 999, 1).setDataValidation(dropdown(FORMAT_VALUES));
  sessions.setFrozenRows(1);

  const counts = ss.insertSheet('Keyword counts');
  const kwPrimary = columnLetter_(col('Keyword_primary'));
  const kwOptional = columnLetter_(col('Keyword_optional'));
  counts.getRange('A1').setFormula(
    '=QUERY(FLATTEN(Submissions!' + kwPrimary + '2:' + kwOptional + '), ' +
    '"select Col1, count(Col1) where Col1 is not null group by Col1 ' +
    'order by count(Col1) desc label Col1 \'Keyword\', count(Col1) \'Submissions\'", 0)');
}

// ── RESPONSES → "Submissions" ────────────────────────────────────────────────

/** Trigger: runs on every new or edited form response. */
function onFormSubmit(e) {
  const created = upsertResponse_(e.response);
  if (created && CONFIG.sendConfirmationEmail) sendConfirmation_(created);
}

/** Re-copies every form response. Run manually if the trigger ever missed something. */
function resyncAll() {
  const form = FormApp.openById(prop_('FORM_ID'));
  form.getResponses().forEach(r => upsertResponse_(r));
}

function upsertResponse_(response) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = SpreadsheetApp.openById(prop_('SHEET_ID')).getSheetByName('Submissions');
    const record = responseToRecord_(response);

    const idCol = AUTO_HEADERS.indexOf('Response_ID') + 1;
    const lastRow = sheet.getLastRow();
    const ids = lastRow > 1 ? sheet.getRange(2, idCol, lastRow - 1, 1).getValues().flat() : [];
    const existing = ids.indexOf(record.Response_ID);

    let row;
    const isNew = existing < 0;
    if (!isNew) {
      row = existing + 2;
      const kept = sheet.getRange(row, 1, 1, 2).getValues()[0];
      record.Submission_ID = kept[0];
      record.Submitted = kept[1];
    } else {
      row = lastRow + 1;
      record.Submission_ID = CONFIG.idPrefix + String(row - 1).padStart(3, '0');
      record.Submitted = record.Last_edited;
      sheet.getRange(row, AUTO_HEADERS.length + 1).setValue('Pending');
    }

    sheet.getRange(row, 1, 1, AUTO_HEADERS.length)
      .setValues([AUTO_HEADERS.map(h => record[h] === undefined ? '' : record[h])]);
    return isNew ? record : null;
  } finally {
    lock.releaseLock();
  }
}

function sendConfirmation_(r) {
  if (!r.Email) return;
  const lines = [
    'Dear ' + r.First_name + ',',
    '',
    'thank you for registering for ECOFLOR 2027 (3–6 February 2027, Prague).',
    'Your submission ID is ' + r.Submission_ID + '.',
    '',
    'Contribution: ' + r.Contribution,
  ];
  if (r.Title) {
    lines.push('Title: ' + r.Title);
    const allKeywords = [r.Keyword_primary, r.Keyword_optional].filter(Boolean).join(', ');
    if (allKeywords) lines.push('Keywords: ' + allKeywords);
  }
  lines.push('',
    'You can change your registration or abstract until ' + CONFIG.deadline + ' using this link:',
    r.Edit_URL, '',
    'Best wishes,', 'the ECOFLOR 2027 organising team');
  MailApp.sendEmail({
    to: r.Email,
    replyTo: CONFIG.replyTo,
    name: 'ECOFLOR 2027',
    subject: 'ECOFLOR 2027 – registration received (' + r.Submission_ID + ')',
    body: lines.join('\n'),
  });
}

function responseToRecord_(response) {
  const itemMap = JSON.parse(prop_('ITEM_MAP'));
  const keyById = {};
  Object.keys(itemMap).forEach(k => { keyById[itemMap[k]] = k; });

  const answers = {};
  response.getItemResponses().forEach(ir => {
    const key = keyById[ir.getItem().getId()];
    if (key) answers[key] = ir.getResponse();
  });

  const presenting = answers.Contribution && answers.Contribution !== CONTRIBUTION.none;
  const abstract = presenting ? cleanParagraphs_(answers.Abstract) : '';

  // Handle both old (3 keywords) and new (primary + optional) formats
  let keyword_primary = '';
  let keyword_optional = '';
  if (presenting) {
    // New format: separate primary and optional fields
    if (answers.Keyword_primary) {
      keyword_primary = cleanLine_(answers.Keyword_primary);
    }
    if (answers.Keyword_optional) {
      const optional = Array.isArray(answers.Keyword_optional)
        ? answers.Keyword_optional
        : [answers.Keyword_optional];
      keyword_optional = optional.map(cleanLine_).join('; ');
    }
  }

  return {
    Response_ID: response.getId(),
    Edit_URL: response.getEditResponseUrl(),
    Last_edited: response.getTimestamp(),
    Email: response.getRespondentEmail(),
    First_name: cleanLine_(answers.First_name),
    Last_name: cleanLine_(answers.Last_name),
    Affiliation: cleanLine_(answers.Affiliation),
    Country: cleanLine_(answers.Country),
    Career_stage: answers.Career_stage || '',
    Contribution: answers.Contribution || '',
    Title: presenting ? cleanLine_(answers.Title).replace(/\.$/, '') : '',
    Authors: presenting ? cleanLine_(answers.Authors) : '',
    Affiliations: presenting ? cleanLines_(answers.Affiliations) : '',
    Abstract: abstract,
    Word_count: abstract ? abstract.split(/\s+/).length : '',
    Keyword_primary: keyword_primary,
    Keyword_optional: keyword_optional,
    Workshop: answers.Workshop || '',
    Workshop_proposal: cleanParagraphs_(answers.Workshop_proposal),
    Excursion: answers.Excursion || '',
    Dinner: answers.Dinner || '',
    Diet: answers.Diet || '',
    Diet_notes: cleanLine_(answers.Diet_notes),
    Invitation_letter: answers.Invitation_letter || '',
    Comments: cleanParagraphs_(answers.Comments),
  };
}

// ── TEXT CLEANING ────────────────────────────────────────────────────────────

/** One line: no line breaks, single spaces. */
function cleanLine_(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

/** Keeps line structure (affiliations): trims each line, drops empty lines. */
function cleanLines_(s) {
  return String(s || '').split(/\r?\n/).map(cleanLine_).filter(Boolean).join('\n');
}

/** Keeps paragraphs (blank line between them), joins hard-wrapped lines inside a paragraph. */
function cleanParagraphs_(s) {
  return String(s || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)
    .map(cleanLine_).filter(Boolean).join('\n\n');
}

/** "Other" answers may hold several keywords separated by ; or , */
function splitKeywords_(selected) {
  const out = [];
  selected.forEach(k => {
    if (KEYWORDS.indexOf(k) >= 0) out.push(k);
    else String(k).split(/[;,]/).map(cleanLine_).filter(Boolean).forEach(x => out.push(x));
  });
  return out;
}

// ── HELPERS ──────────────────────────────────────────────────────────────────

function prop_(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error('Missing script property ' + name + ' — run setup() first.');
  return value;
}

function columnLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; }
  return s;
}

// ── SCIENTIFIC COMMITTEE REVIEW WEB APP API ─────────────────────────────────
// Deploy → New deployment → Type: Web app
//   Execute as: Me
//   Who has access: Anyone
// Paste the resulting Web App URL into the Scientific Committee Review App.

const INDIVIDUAL_REVIEWS_SHEET = 'Committee_Reviews';
const INDIVIDUAL_REVIEWS_HEADERS = [
  'Submission_ID', 'Reviewer', 'Vote', 'Suggested_format', 'Suggested_session', 'Score', 'Notes', 'Updated_at'
];

function getSpreadsheet_() {
  return SpreadsheetApp.openById('1Bteqfwar_brI1vX9S5TOdTiFa-sOn9uMuxG4dkG8Bco');
}

function ensureReviewsSheet_(ss) {
  let sh = ss.getSheetByName(INDIVIDUAL_REVIEWS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(INDIVIDUAL_REVIEWS_SHEET);
    sh.getRange(1, 1, 1, INDIVIDUAL_REVIEWS_HEADERS.length)
      .setValues([INDIVIDUAL_REVIEWS_HEADERS])
      .setFontWeight('bold').setBackground('#5B9E9E').setFontColor('white');
    sh.setFrozenRows(1);
  }
  return sh;
}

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
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).trim() : '';
    const ss = getSpreadsheet_();
    const subSheet = ss.getSheetByName('Submissions');
    const sessSheet = ss.getSheetByName('Sessions');

    if (action === 'lookupTalk') {
      const rawId = (e && e.parameter && e.parameter.id) ? String(e.parameter.id).trim() : '';
      return jsonResponse_(handleLookupTalk_(subSheet, sessSheet, rawId));
    }

    if (action === 'listTalks') {
      return jsonResponse_(handleListTalks_(subSheet, sessSheet));
    }

    const revSheet = ensureReviewsSheet_(ss);
    return jsonResponse_({
      ok: true,
      submissions: sheetToObjects_(subSheet),
      sessions: sheetToObjects_(sessSheet),
      reviews: sheetToObjects_(revSheet),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const ss = getSpreadsheet_();
    const action = body.action || 'saveDecision';

    if (action === 'saveDecision' || action === 'bulkSaveDecisions') {
      const subSheet = ss.getSheetByName('Submissions');
      const data = subSheet.getDataRange().getValues();
      const headers = data[0].map(String);
      const idIdx = headers.indexOf('Submission_ID');
      const rowById = {};
      for (let r = 1; r < data.length; r++) {
        rowById[String(data[r][idIdx]).trim()] = r + 1;
      }

      const items = action === 'bulkSaveDecisions' ? (body.items || []) : [body];
      const fields = ['Status', 'Final_format', 'Session_ID', 'Order', 'Reviewer', 'Review_notes'];
      items.forEach(item => {
        const rowNum = rowById[String(item.Submission_ID || '').trim()];
        if (!rowNum) return;
        // Only write non-empty decisions so an unreviewed row from one browser never overwrites a decided row from another reviewer
        const hasDecision = Boolean(
          (item.Final_format && String(item.Final_format).trim() !== '') ||
          (item.Session_ID && String(item.Session_ID).trim() !== '') ||
          (item.Status && String(item.Status).trim() !== '' && String(item.Status).trim() !== 'Pending') ||
          (item.Review_notes && String(item.Review_notes).trim() !== '')
        );
        if (action === 'bulkSaveDecisions' && !hasDecision) return;
        fields.forEach(f => {
          if (item[f] !== undefined && String(item[f]).trim() !== '') {
            const colIdx = headers.indexOf(f);
            if (colIdx >= 0) {
              subSheet.getRange(rowNum, colIdx + 1).setValue(item[f]);
            }
          }
        });
      });
      return jsonResponse_({ ok: true, updated: items.length });
    }

    if (action === 'saveReview') {
      const revSheet = ensureReviewsSheet_(ss);
      const data = revSheet.getDataRange().getValues();
      const subId = String(body.Submission_ID || '').trim();
      const reviewer = String(body.Reviewer || '').trim();
      if (!subId || !reviewer) throw new Error('Submission_ID and Reviewer are required.');

      let targetRow = -1;
      for (let r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === subId &&
            String(data[r][1]).trim().toLowerCase() === reviewer.toLowerCase()) {
          targetRow = r + 1;
          break;
        }
      }
      if (targetRow < 0) targetRow = revSheet.getLastRow() + 1;

      const rowValues = [
        subId,
        reviewer,
        body.Vote || '',
        body.Suggested_format || '',
        body.Suggested_session || '',
        body.Score !== undefined ? body.Score : '',
        body.Notes || '',
        new Date().toISOString(),
      ];
      revSheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);
      return jsonResponse_({ ok: true });
    }

    if (action === 'saveSessions') {
      const sessSheet = ss.getSheetByName('Sessions');
      const sessions = body.sessions || [];
      const lastRow = sessSheet.getLastRow();
      if (lastRow > 1) {
        sessSheet.getRange(2, 1, lastRow - 1, SESSION_HEADERS.length).clearContent();
      }
      if (sessions.length > 0) {
        const rows = sessions.map(s => SESSION_HEADERS.map(h => s[h] !== undefined ? s[h] : ''));
        sessSheet.getRange(2, 1, rows.length, SESSION_HEADERS.length).setValues(rows);
      }
      return jsonResponse_({ ok: true, count: sessions.length });
    }

    if (action === 'uploadSlides') {
      return jsonResponse_(handleSlideUpload_(ss, body));
    }

    if (action === 'messageSpeaker') {
      return jsonResponse_(handleMessageSpeaker_(ss, body));
    }

    if (action === 'emailMyNotes') {
      return jsonResponse_(handleEmailMyNotes_(body));
    }

    return jsonResponse_({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ── ACCEPTANCE & MODALITY NOTIFICATION EMAILS ───────────────────────────────
// 1. Run `sendAcceptanceEmailsPreview()` first: sends 4 sample emails (Rising Star,
//    Oral, Poster, Attending-only) ONLY to PREVIEW_RECIPIENT without modifying the sheet.
// 2. When satisfied, run `sendAcceptanceEmailsLIVE()`: sends personalised emails to
//    all active participants, logs timestamps in an `Acceptance_email_sent` column,
//    deduplicates repeat emails, and respects daily Gmail/Workspace sending quotas.

const ACCEPTANCE_EMAIL_CONFIG = {
  previewRecipient: 'stencj@natur.cuni.cz', // Change if testing from another inbox
  websiteUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/',
  programmeUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/#programme',
  whatsappUrl: 'https://chat.whatsapp.com/KCycNVzqLEm1orgBQGjrQ2',
  discordUrl: 'https://discord.gg/YCXbyRmUX5',
  blueskyUrl: 'https://bsky.app/profile/ecoflor.bsky.social',
  instagramUrl: 'https://www.instagram.com/ecoflor2027',
  senderName: 'ECOFLOR 2027',
  replyTo: CONFIG.replyTo, // 'ecoflor2027@googlegroups.com'
  sentColumnHeader: 'Acceptance_email_sent',
};

function sendAcceptanceEmailsPreview() {
  sendAcceptanceEmails_({ previewOnly: true });
}

function sendAcceptanceEmailsLIVE() {
  sendAcceptanceEmails_({ previewOnly: false });
}

function sendAcceptanceEmails_(opts) {
  const previewOnly = Boolean(opts && opts.previewOnly);
  const ss = getSpreadsheet_();
  const subSheet = ss.getSheetByName('Submissions');
  const sessSheet = ss.getSheetByName('Sessions');

  const sessionsById = {};
  sheetToObjects_(sessSheet).forEach(s => {
    sessionsById[String(s.Session_ID).trim()] = s;
  });

  const data = subSheet.getDataRange().getDisplayValues();
  if (data.length < 2) {
    Logger.log('No rows found in Submissions.');
    return;
  }

  const headers = data[0].map(h => String(h).trim());
  let sentColIdx = headers.indexOf(ACCEPTANCE_EMAIL_CONFIG.sentColumnHeader);
  if (sentColIdx < 0 && !previewOnly) {
    sentColIdx = headers.length;
    subSheet.getRange(1, sentColIdx + 1)
      .setValue(ACCEPTANCE_EMAIL_CONFIG.sentColumnHeader)
      .setFontWeight('bold')
      .setBackground('#E0A030');
    headers.push(ACCEPTANCE_EMAIL_CONFIG.sentColumnHeader);
  }

  // Build row objects with sheet row numbers (1-indexed)
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const obj = { _rowNum: i + 1 };
    headers.forEach((h, c) => { obj[h] = String(data[i][c] || '').trim(); });
    if (obj.Submission_ID || obj.Email) rows.push(obj);
  }

  // Deduplicate only exact accidental double-submissions where email, name, AND title
  // are all identical (if names or titles differ, each row sends its own email)
  const dedupKey_ = r => [r.Email, r.First_name, r.Last_name, r.Title]
    .map(s => String(s || '').trim().toLowerCase()).join('|');

  const primaryByKey = {};
  rows.forEach(r => {
    if (r.Status === 'Withdrawn' || r.Status === 'Rejected') return;
    if (!r.Email) return;
    const dKey = dedupKey_(r);
    const prev = primaryByKey[dKey];
    if (!prev || (r.Status === 'Accepted' && prev.Status !== 'Accepted')) {
      primaryByKey[dKey] = r;
    }
  });

  if (previewOnly) {
    const target = ACCEPTANCE_EMAIL_CONFIG.previewRecipient || Session.getActiveUser().getEmail();
    const wantedCategories = ['Rising Star', 'Oral', 'Poster', 'Attending'];
    let sentPreview = 0;
    wantedCategories.forEach(cat => {
      const sample = rows.find(r => {
        if (r.Status === 'Withdrawn' || r.Status === 'Rejected') return false;
        const dKey = dedupKey_(r);
        if (primaryByKey[dKey] && primaryByKey[dKey].Submission_ID !== r.Submission_ID) return false;
        return classifyModality_(r) === cat;
      });
      if (!sample) return;
      const msg = buildAcceptanceEmail_(sample, sessionsById);
      if (!msg) return;
      MailApp.sendEmail({
        to: target,
        replyTo: ACCEPTANCE_EMAIL_CONFIG.replyTo,
        name: ACCEPTANCE_EMAIL_CONFIG.senderName,
        subject: '[PREVIEW: ' + cat + '] ' + msg.subject,
        body: msg.textBody,
        htmlBody: msg.htmlBody,
      });
      sentPreview++;
      Logger.log('Sent preview (' + cat + ') for ' + sample.Submission_ID + ' → ' + target);
    });
    Logger.log('Preview complete. Sent ' + sentPreview + ' sample emails to ' + target +
      '. Remaining daily quota: ' + MailApp.getRemainingDailyQuota());
    return;
  }

  let sentCount = 0;
  let skippedCount = 0;
  for (const r of rows) {
    if (r[ACCEPTANCE_EMAIL_CONFIG.sentColumnHeader]) {
      skippedCount++;
      continue;
    }
    if (r.Status === 'Withdrawn' || r.Status === 'Rejected') {
      skippedCount++;
      continue;
    }
    if (!r.Email) {
      Logger.log('Skipping ' + r.Submission_ID + ': missing email');
      continue;
    }
    const dKey = dedupKey_(r);
    const primary = primaryByKey[dKey];
    if (primary && primary.Submission_ID !== r.Submission_ID) {
      subSheet.getRange(r._rowNum, sentColIdx + 1)
        .setValue('Skipped (exact duplicate of ' + primary.Submission_ID + ')');
      Logger.log('Skipping ' + r.Submission_ID + ' (exact duplicate of ' + primary.Submission_ID + ')');
      skippedCount++;
      continue;
    }

    const msg = buildAcceptanceEmail_(r, sessionsById);
    if (!msg) {
      Logger.log('WARNING – Skipping ' + r.Submission_ID + ': undecided status/modality (' +
        r.Contribution + ' / ' + r.Status + ' / ' + r.Final_format + ')');
      continue;
    }

    const quota = MailApp.getRemainingDailyQuota();
    if (quota <= 2) {
      Logger.log('STOPPING SAFELY: Daily email quota nearly reached (remaining: ' + quota +
        '). Run sendAcceptanceEmailsLIVE() again tomorrow to send the rest.');
      break;
    }

    MailApp.sendEmail({
      to: r.Email,
      replyTo: ACCEPTANCE_EMAIL_CONFIG.replyTo,
      name: ACCEPTANCE_EMAIL_CONFIG.senderName,
      subject: msg.subject,
      body: msg.textBody,
      htmlBody: msg.htmlBody,
    });

    const stamp = 'Sent ' + new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    subSheet.getRange(r._rowNum, sentColIdx + 1).setValue(stamp);
    SpreadsheetApp.flush();
    sentCount++;
    Utilities.sleep(250);
  }

  Logger.log('Done! Sent: ' + sentCount + ', Skipped: ' + skippedCount +
    ', Remaining daily quota: ' + MailApp.getRemainingDailyQuota());
}

function classifyModality_(r) {
  if (r.Contribution === CONTRIBUTION.none) return 'Attending';
  if (r.Status !== 'Accepted') return null;
  if (r.Final_format === 'Rising Star') return 'Rising Star';
  if (r.Final_format === 'Oral') return 'Oral';
  if (r.Final_format === 'Poster') return 'Poster';
  return null;
}

function escapeHtmlEmail_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTitleHtml_(title) {
  return escapeHtmlEmail_(title).replace(/_([^_]+)_/g, '<i>$1</i>');
}

function formatTitleText_(title) {
  return String(title || '').replace(/_([^_]+)_/g, '$1');
}

function buildAcceptanceEmail_(r, sessionsById) {
  const modality = classifyModality_(r);
  if (!modality) return null;

  const fullName = [r.First_name, r.Last_name].filter(Boolean).join(' ');
  const subject = 'ECOFLOR 2027 – Registration & Contribution Update (' + r.Submission_ID + ' – ' + fullName + ')';
  const session = sessionsById[String(r.Session_ID || '').trim()] || null;
  const titleHtml = formatTitleHtml_(r.Title);
  const titleText = formatTitleText_(r.Title);

  let decisionHtml = '';
  let decisionText = '';

  if (modality === 'Rising Star') {
    const sessLine = session
      ? 'Session ' + session.Session_ID + ': ' + session.Session_Name + ' (' + session.Day + ')'
      : 'Thursday 4 February 2027';
    decisionHtml =
      '<p>We are delighted to inform you that your abstract has been <strong>accepted as a Rising Stars talk</strong> at <strong>ECOFLOR 2027</strong> (3–6 February 2027, Prague)!</p>' +
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:12px 16px;margin:16px 0;">' +
      '<div><strong>Submission ID:</strong> ' + escapeHtmlEmail_(r.Submission_ID) + '</div>' +
      '<div><strong>Accepted format:</strong> Rising Stars talk (20 minutes total: 15 min presentation + 5 min Q&amp;A; slides 16:9 PDF or PPTX)</div>' +
      '<div><strong>Title:</strong> ' + titleHtml + '</div>' +
      '<div><strong>Preliminary session:</strong> ' + escapeHtmlEmail_(sessLine) + '</div>' +
      '<div><strong>Slide upload deadline:</strong> Tuesday 2 February 2027 (upload link &amp; recording consent form will follow)</div>' +
      '</div>';
    decisionText =
      'We are delighted to inform you that your abstract has been ACCEPTED as a RISING STARS TALK at ECOFLOR 2027 (3–6 February 2027, Prague)!\n\n' +
      '  Submission ID: ' + r.Submission_ID + '\n' +
      '  Accepted format: Rising Stars talk (20 minutes total: 15 min presentation + 5 min Q&A; slides 16:9 PDF or PPTX)\n' +
      '  Title: ' + titleText + '\n' +
      '  Preliminary session: ' + sessLine + '\n' +
      '  Slide upload deadline: Tuesday 2 February 2027 (upload link & recording consent form will follow)';
  } else if (modality === 'Oral') {
    const requestedRS = r.Contribution === CONTRIBUTION.risingStar;
    const rsNoteHtml = requestedRS
      ? '<p>Due to the very limited number of Rising Stars slots, we could not include your talk in that category, and we are very pleased to feature your work as a standard oral presentation instead.</p>'
      : '';
    const rsNoteText = requestedRS
      ? 'Due to the very limited number of Rising Stars slots, we could not include your talk in that category, and we are very pleased to feature your work as a standard oral presentation instead.\n\n'
      : '';
    const sessLine = session
      ? 'Session ' + session.Session_ID + ': ' + session.Session_Name + ' (' + session.Day + ')'
      : 'To be announced in the programme';
    decisionHtml =
      '<p>We are pleased to inform you that your abstract has been <strong>accepted for an Oral presentation</strong> at <strong>ECOFLOR 2027</strong> (3–6 February 2027, Prague)!</p>' +
      rsNoteHtml +
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:12px 16px;margin:16px 0;">' +
      '<div><strong>Submission ID:</strong> ' + escapeHtmlEmail_(r.Submission_ID) + '</div>' +
      '<div><strong>Accepted format:</strong> Oral presentation (12 minutes total: 10 min talk + 2 min Q&amp;A; slides 16:9 PDF or PPTX)</div>' +
      '<div><strong>Title:</strong> ' + titleHtml + '</div>' +
      '<div><strong>Preliminary session:</strong> ' + escapeHtmlEmail_(sessLine) + '</div>' +
      '<div><strong>Slide upload deadline:</strong> Tuesday 2 February 2027 (upload link &amp; recording consent form will follow)</div>' +
      '</div>';
    decisionText =
      'We are pleased to inform you that your abstract has been ACCEPTED for an ORAL PRESENTATION at ECOFLOR 2027 (3–6 February 2027, Prague)!\n\n' +
      rsNoteText +
      '  Submission ID: ' + r.Submission_ID + '\n' +
      '  Accepted format: Oral presentation (12 minutes total: 10 min talk + 2 min Q&A; slides 16:9 PDF or PPTX)\n' +
      '  Title: ' + titleText + '\n' +
      '  Preliminary session: ' + sessLine + '\n' +
      '  Slide upload deadline: Tuesday 2 February 2027 (upload link & recording consent form will follow)';
  } else if (modality === 'Poster') {
    const requestedOralOnly = r.Contribution === CONTRIBUTION.oral;
    const switchNoteHtml = requestedOralOnly
      ? '<p>Due to the high number of oral submissions and limited lecture-hall slots, we are unable to accommodate an oral talk, and we are pleased to invite you to present your work as a poster.</p>'
      : '';
    const switchNoteText = requestedOralOnly
      ? 'Due to the high number of oral submissions and limited lecture-hall slots, we are unable to accommodate an oral talk, and we are pleased to invite you to present your work as a poster.\n\n'
      : '';
    decisionHtml =
      '<p>We are pleased to inform you that your abstract has been <strong>accepted for a Poster presentation</strong> at <strong>ECOFLOR 2027</strong> (3–6 February 2027, Prague)!</p>' +
      switchNoteHtml +
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:12px 16px;margin:16px 0;">' +
      '<div><strong>Submission ID:</strong> ' + escapeHtmlEmail_(r.Submission_ID) + '</div>' +
      '<div><strong>Accepted format:</strong> Poster presentation (A0 portrait / vertical, 841 × 1189 mm)</div>' +
      '<div><strong>Title:</strong> ' + titleHtml + '</div>' +
      '<div><strong>Poster sessions:</strong> Displayed throughout Thursday 4 &amp; Friday 5 February (dedicated sessions on both days)</div>' +
      '</div>';
    decisionText =
      'We are pleased to inform you that your abstract has been ACCEPTED for a POSTER PRESENTATION at ECOFLOR 2027 (3–6 February 2027, Prague)!\n\n' +
      switchNoteText +
      '  Submission ID: ' + r.Submission_ID + '\n' +
      '  Accepted format: Poster presentation (A0 portrait / vertical, 841 x 1189 mm)\n' +
      '  Title: ' + titleText + '\n' +
      '  Poster sessions: Displayed throughout Thursday 4 & Friday 5 February (dedicated sessions on both days)';
  } else {
    decisionHtml =
      '<p>We are pleased to confirm that your <strong>registration to attend ECOFLOR 2027</strong> (3–6 February 2027, Prague) has been <strong>accepted</strong>!</p>' +
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:12px 16px;margin:16px 0;">' +
      '<div><strong>Registration ID:</strong> ' + escapeHtmlEmail_(r.Submission_ID) + '</div>' +
      '<div><strong>Participation modality:</strong> Attending without presentation</div>' +
      '</div>';
    decisionText =
      'We are pleased to confirm that your REGISTRATION to attend ECOFLOR 2027 (3–6 February 2027, Prague) has been ACCEPTED!\n\n' +
      '  Registration ID: ' + r.Submission_ID + '\n' +
      '  Participation modality: Attending without presentation';
  }

  const isTalk = modality === 'Oral' || modality === 'Rising Star';
  const slidesNoteHtml = isTalk
    ? '<p><strong>Presentation upload &amp; recording permission:</strong><br>' +
      'To keep session transitions smooth, we will collect all presentation files (16:9 PDF, PPTX or HTML) online in advance — <strong>no later than Tuesday 2 February 2027</strong> (the day before the conference begins). ' +
      'We will send the upload link in our upcoming practical email, where you will also be able to indicate whether you give permission for your talk to be recorded.</p>'
    : '';
  const slidesNoteText = isTalk
    ? '\nPRESENTATION UPLOAD & RECORDING PERMISSION:\n' +
      'To keep session transitions smooth, we will collect all presentation files (16:9 PDF or PPTX) online in advance — no later than Tuesday 2 February 2027 (the day before the conference begins). ' +
      'We will send the upload link in our upcoming practical email, where you will also be able to indicate whether you give permission for your talk to be recorded.\n'
    : '';

  const htmlBody =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14.5px;line-height:1.55;color:#1A2B2B;max-width:640px;">' +
    '<p>Dear ' + escapeHtmlEmail_(r.First_name) + ',</p>' +
    decisionHtml +
    slidesNoteHtml +
    '<p><strong>What comes next:</strong><br>' +
    'Further practical information — including details about the <strong>Wednesday workshops</strong> and <strong>payment instructions for the Thursday conference dinner</strong> — will follow soon in a separate email. ' +
    'In the meantime, you can explore the preliminary schedule and venue details on the <a href="' + ACCEPTANCE_EMAIL_CONFIG.programmeUrl + '" style="color:#2A8A8A;font-weight:bold;">conference website</a>.</p>' +
    '<p>If your plans have changed or you are no longer able to attend, please let us know as soon as possible simply by replying to this email.</p>' +
    '<p>We look forward to welcoming you to Prague in February!<br><br>' +
    'Best wishes,<br>' +
    '<strong>The ECOFLOR 2027 Organising Team</strong></p>' +
    '<hr style="border:none;border-top:1px solid #D5E2E2;margin:24px 0 12px;">' +
    '<div style="font-size:12px;color:#5A6E6E;line-height:1.55;">' +
    '<strong>ECOFLOR 2027</strong> – 24th Annual Meeting of the Floral Ecology and Evolution Working Group (AEET)<br>' +
    '3–6 February 2027 · Faculty of Science, Charles University · Viničná 7, 128 00 Prague 2, Czech Republic<br>' +
    '🌐 <a href="' + ACCEPTANCE_EMAIL_CONFIG.websiteUrl + '" style="color:#2A8A8A;">Website</a> · ' +
    '📅 <a href="' + ACCEPTANCE_EMAIL_CONFIG.programmeUrl + '" style="color:#2A8A8A;">Programme</a> · ' +
    '💬 <a href="' + ACCEPTANCE_EMAIL_CONFIG.whatsappUrl + '" style="color:#2A8A8A;">WhatsApp</a> · ' +
    '👾 <a href="' + ACCEPTANCE_EMAIL_CONFIG.discordUrl + '" style="color:#2A8A8A;">Discord</a> · ' +
    '🦋 <a href="' + ACCEPTANCE_EMAIL_CONFIG.blueskyUrl + '" style="color:#2A8A8A;">Bluesky</a> · ' +
    '📷 <a href="' + ACCEPTANCE_EMAIL_CONFIG.instagramUrl + '" style="color:#2A8A8A;">Instagram</a><br>' +
    '✉️ Contact: <a href="mailto:' + ACCEPTANCE_EMAIL_CONFIG.replyTo + '" style="color:#2A8A8A;">' + ACCEPTANCE_EMAIL_CONFIG.replyTo + '</a> ' +
    '<em>(simply reply to this email)</em>' +
    '</div>' +
    '</div>';

  const textBody = [
    'Dear ' + r.First_name + ',',
    '',
    decisionText,
    slidesNoteText ? slidesNoteText : '',
    'WHAT COMES NEXT:',
    'Further practical information — including details about the Wednesday workshops and payment instructions for the Thursday conference dinner — will follow soon in a separate email.',
    'In the meantime, you can explore the preliminary schedule and venue details on the conference website:',
    ACCEPTANCE_EMAIL_CONFIG.programmeUrl,
    '',
    'If your plans have changed or you are no longer able to attend, please let us know as soon as possible simply by replying to this email.',
    '',
    'We look forward to welcoming you to Prague in February!',
    '',
    'Best wishes,',
    'The ECOFLOR 2027 Organising Team',
    '',
    '------------------------------------------------------------------------',
    'ECOFLOR 2027 – 24th Annual Meeting of the Floral Ecology and Evolution Working Group (AEET)',
    '3–6 February 2027 | Faculty of Science, Charles University | Vinicna 7, 128 00 Prague 2, Czech Republic',
    'Website:   ' + ACCEPTANCE_EMAIL_CONFIG.websiteUrl,
    'Programme: ' + ACCEPTANCE_EMAIL_CONFIG.programmeUrl,
    'WhatsApp:  ' + ACCEPTANCE_EMAIL_CONFIG.whatsappUrl,
    'Discord:   ' + ACCEPTANCE_EMAIL_CONFIG.discordUrl,
    'Bluesky:   ' + ACCEPTANCE_EMAIL_CONFIG.blueskyUrl,
    'Instagram: ' + ACCEPTANCE_EMAIL_CONFIG.instagramUrl,
    'Contact:   ' + ACCEPTANCE_EMAIL_CONFIG.replyTo + ' (simply reply to this email)',
  ].join('\n');

  return { subject: subject, textBody: textBody, htmlBody: htmlBody };
}

// ── PRESENTATION SLIDE UPLOAD, DRIVE AUTO-FILING & AV CHECKLIST ─────────────
// Speakers upload slides via `slides.html` (or `slides.html?id=EF27-xxx`).
// Organisers & session chairs view/print the AV & Recording checklist at `slides.html?view=av`.
//
// First-time setup in Apps Script:
//   1. Run `setupSlidesFolders()` once in the editor to grant Google Drive permission
//      and pre-create the "ECOFLOR 2027 – Presentations" folder + 8 Session subfolders.
//   2. Click Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.

const SLIDE_UPLOAD_CONFIG = {
  rootFolderName: 'ECOFLOR 2027 – Presentations',
  archiveFolderName: '_archive_older_versions',
  uploadPageUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/slides.html',
  deadlineLabel: 'Tuesday 2 February 2027 (23:59 CET)',
  allowedExtensions: ['pdf', 'pptx', 'ppt', 'ppsx', 'key'],
  sheetColumns: [
    'Recording_consent',
    'Has_audio_video',
    'Slide_filename',
    'Slide_file_url',
    'Slides_uploaded_at',
    'Speaker_slide_notes',
  ],
};

/** Run once in Apps Script editor to authorize DriveApp & create all session folders. */
function setupSlidesFolders() {
  const ss = getSpreadsheet_();
  const sessSheet = ss.getSheetByName('Sessions');
  const sessions = sheetToObjects_(sessSheet);
  const root = getOrCreateSlidesRootFolder_();
  let created = 0;
  sessions.forEach(s => {
    if (String(s.Type || '').trim() === 'Poster') return;
    const folder = getOrCreateSessionFolder_(root, s);
    Logger.log('Session folder ready: ' + folder.getName() + ' → ' + folder.getUrl());
    created++;
  });
  ensureSlideTrackingColumns_(ss.getSheetByName('Submissions'));
  Logger.log('All ' + created + ' oral session folders ready inside: ' + root.getUrl());
}

function normalizeSubmissionId_(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (/^EF27-\d+$/.test(s)) {
    const num = s.split('-')[1];
    return 'EF27-' + num.padStart(3, '0');
  }
  if (/^\d+$/.test(s)) {
    return 'EF27-' + s.padStart(3, '0');
  }
  return s;
}

function asciiSlug_(str) {
  const s = String(str || '').normalize ? String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '') : String(str || '');
  const cleaned = s
    .replace(/ł/g, 'l').replace(/Ł/g, 'L')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/ø/g, 'o').replace(/Ø/g, 'O')
    .replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'Speaker';
}

function formatMinutesAsHHMM_(totalMin, sep) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return String(h).padStart(2, '0') + (sep || '') + String(m).padStart(2, '0');
}

function parseHHMMToMinutes_(str) {
  const m = String(str || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return 9 * 60;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

/**
 * Matches R/ecoflor_submissions.R `add_talk_times()` 100%:
 * Rising Stars talks open the session (20 min), followed by standard Oral talks (12 min),
 * ordered by numeric `Order` then `Submission_ID`.
 */
function computeTalkSchedule_(submissions, sessions) {
  const sessionsById = {};
  sessions.forEach(s => {
    sessionsById[String(s.Session_ID || '').trim()] = s;
  });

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
    const startBase = parseHHMMToMinutes_(sess.Start_time);

    const list = bySession[sid].slice().sort((a, b) => {
      const rsA = String(a.Final_format).trim() === 'Rising Star' ? 0 : 1;
      const rsB = String(b.Final_format).trim() === 'Rising Star' ? 0 : 1;
      if (rsA !== rsB) return rsA - rsB;
      const ordA = a.Order !== '' && !isNaN(Number(a.Order)) ? Number(a.Order) : 9999;
      const ordB = b.Order !== '' && !isNaN(Number(b.Order)) ? Number(b.Order) : 9999;
      if (ordA !== ordB) return ordA - ordB;
      return String(a.Submission_ID).localeCompare(String(b.Submission_ID));
    });

    let cursorMin = startBase;
    list.forEach((t, idx) => {
      const dur = String(t.Final_format).trim() === 'Rising Star' ? 20 : defaultSlot;
      const startMin = cursorMin;
      const endMin = cursorMin + dur;
      cursorMin = endMin;

      scheduleBySubId[String(t.Submission_ID).trim()] = {
        Submission_ID: String(t.Submission_ID).trim(),
        Slot_pos: idx + 1,
        Slot_label: String(idx + 1).padStart(2, '0'),
        Duration_min: dur,
        Start_HHMM: formatMinutesAsHHMM_(startMin, ''),
        Start_time: formatMinutesAsHHMM_(startMin, ':'),
        End_time: formatMinutesAsHHMM_(endMin, ':'),
        Time_range: formatMinutesAsHHMM_(startMin, ':') + '–' + formatMinutesAsHHMM_(endMin, ':'),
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
  if (!row) {
    return { ok: false, error: 'No registration found with ID "' + subId + '". Please check your acceptance email or select your name from the speaker list.' };
  }
  if (row.Status === 'Withdrawn' || row.Status === 'Rejected') {
    return { ok: false, error: 'Registration ' + subId + ' is marked as ' + row.Status + '.' };
  }
  const fmt = String(row.Final_format || '').trim();
  if (row.Status !== 'Accepted' || (fmt !== 'Oral' && fmt !== 'Rising Star')) {
    const label = fmt === 'Poster' ? 'a Poster presentation (printed A0 portrait brought on-site)' : 'attending without an oral presentation';
    return {
      ok: false,
      error: subId + ' (' + row.First_name + ' ' + row.Last_name + ') is registered as ' + label + '. Advance slide upload is only needed for Oral and Rising Stars talks.',
    };
  }

  const { scheduleBySubId } = computeTalkSchedule_(submissions, sessions);
  return {
    ok: true,
    talk: toPublicTalkRecord_(row, scheduleBySubId[subId]),
  };
}

function handleListTalks_(subSheet, sessSheet) {
  const submissions = sheetToObjects_(subSheet);
  const sessions = sheetToObjects_(sessSheet);
  const { scheduleBySubId } = computeTalkSchedule_(submissions, sessions);

  const oralSessions = sessions
    .filter(s => String(s.Type || '').trim() !== 'Poster')
    .sort((a, b) => Number(a.Session_ID) - Number(b.Session_ID));

  const talks = submissions
    .filter(r => String(r.Status || '').trim() === 'Accepted' &&
      (String(r.Final_format || '').trim() === 'Oral' || String(r.Final_format || '').trim() === 'Rising Star'))
    .map(r => toPublicTalkRecord_(r, scheduleBySubId[String(r.Submission_ID || '').trim()]))
    .sort((a, b) => {
      if (Number(a.Session_ID) !== Number(b.Session_ID)) return Number(a.Session_ID) - Number(b.Session_ID);
      return Number(a.Slot_pos) - Number(b.Slot_pos);
    });

  return {
    ok: true,
    sessions: oralSessions,
    talks: talks,
    rootFolderUrl: getSlidesRootFolderUrlIfExists_(),
    deadline: SLIDE_UPLOAD_CONFIG.deadlineLabel,
    updatedAt: new Date().toISOString(),
  };
}

function ensureSlideTrackingColumns_(subSheet) {
  const lastCol = subSheet.getLastColumn();
  const headers = lastCol > 0
    ? subSheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h).trim())
    : [];
  const colMap = {};
  headers.forEach((h, idx) => { colMap[h] = idx + 1; });

  SLIDE_UPLOAD_CONFIG.sheetColumns.forEach(colName => {
    if (!colMap[colName]) {
      const nextCol = headers.length + 1;
      subSheet.getRange(1, nextCol)
        .setValue(colName)
        .setFontWeight('bold')
        .setBackground('#E0A030');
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
  } catch (_) {
    return '';
  }
}

function getOrCreateSlidesRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('SLIDES_ROOT_FOLDER_ID');
  if (savedId) {
    try {
      const existing = DriveApp.getFolderById(savedId);
      if (!existing.isTrashed()) return existing;
    } catch (_) {
      // Folder deleted or inaccessible; fall through to search/create
    }
  }
  const iter = DriveApp.getFoldersByName(SLIDE_UPLOAD_CONFIG.rootFolderName);
  if (iter.hasNext()) {
    const found = iter.next();
    props.setProperty('SLIDES_ROOT_FOLDER_ID', found.getId());
    return found;
  }
  const created = DriveApp.createFolder(SLIDE_UPLOAD_CONFIG.rootFolderName);
  props.setProperty('SLIDES_ROOT_FOLDER_ID', created.getId());
  return created;
}

function buildSessionFolderName_(sess) {
  const sid = String(sess.Session_ID || '0').trim();
  const dayShort = /friday/i.test(String(sess.Day || '')) ? 'Fri' : (/thursday/i.test(String(sess.Day || '')) ? 'Thu' : String(sess.Day || '').slice(0, 3));
  const timeClean = String(sess.Start_time || '').trim().replace(':', 'h').padStart(5, '0');
  const titleClean = String(sess.Session_Name || ('Session ' + sid))
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return ['Session ' + sid, dayShort + ' ' + timeClean, titleClean].filter(Boolean).join(' - ');
}

function getOrCreateSessionFolder_(rootFolder, sess) {
  const prefix = 'Session ' + String(sess.Session_ID || '0').trim() + ' - ';
  const all = rootFolder.getFolders();
  while (all.hasNext()) {
    const f = all.next();
    if (!f.isTrashed() && f.getName().indexOf(prefix) === 0) {
      return f;
    }
  }
  return rootFolder.createFolder(buildSessionFolderName_(sess));
}

function getOrCreateSubfolder_(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

function archiveExistingSpeakerFiles_(sessionFolder, subId) {
  const marker = '_' + subId + '.';
  const files = sessionFolder.getFiles();
  const toArchive = [];
  while (files.hasNext()) {
    const file = files.next();
    if (!file.isTrashed() && file.getName().indexOf(marker) >= 0) {
      toArchive.push(file);
    }
  }
  if (!toArchive.length) return 0;
  const archiveFolder = getOrCreateSubfolder_(sessionFolder, SLIDE_UPLOAD_CONFIG.archiveFolderName);
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  toArchive.forEach(file => {
    file.setName('REPLACED_' + ts + '__' + file.getName());
    file.moveTo(archiveFolder);
  });
  return toArchive.length;
}

function handleSlideUpload_(ss, body) {
  const subId = normalizeSubmissionId_(body.Submission_ID);
  if (!subId) throw new Error('Submission_ID is required.');

  const recConsent = String(body.Recording_consent || '').trim().toUpperCase();
  if (recConsent !== 'YES' && recConsent !== 'NO') {
    throw new Error('Please choose whether your talk may be recorded (YES or NO).');
  }

  const hasAudioVideo = Boolean(body.Has_audio_video);
  const speakerNotes = cleanLine_(body.Speaker_notes || '');
  const externalUrl = String(body.External_url || '').trim();
  const fileBase64 = String(body.File_base64 || '').trim();
  const origName = String(body.File_name || '').trim();

  if (!fileBase64 && !externalUrl) {
    throw new Error('Please select a presentation file (.pdf or .pptx) or provide a download link for files above 35 MB.');
  }
  if (externalUrl && !/^https?:\/\/\S+/i.test(externalUrl)) {
    throw new Error('External download link must start with https:// or http://.');
  }

  const subSheet = ss.getSheetByName('Submissions');
  const sessSheet = ss.getSheetByName('Sessions');
  const data = subSheet.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h).trim());
  const idColIdx = headers.indexOf('Submission_ID');

  let targetRowNum = -1;
  let rowObj = null;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][idColIdx]).trim().toUpperCase() === subId) {
      targetRowNum = i + 1;
      rowObj = {};
      headers.forEach((h, c) => { rowObj[h] = String(data[i][c] || '').trim(); });
      break;
    }
  }
  if (targetRowNum < 0 || !rowObj) {
    throw new Error('Submission ID "' + subId + '" was not found.');
  }
  const fmt = String(rowObj.Final_format || '').trim();
  if (rowObj.Status !== 'Accepted' || (fmt !== 'Oral' && fmt !== 'Rising Star')) {
    throw new Error('Submission ' + subId + ' is not scheduled as an Oral or Rising Stars presentation.');
  }

  const submissions = sheetToObjects_(subSheet);
  const sessions = sheetToObjects_(sessSheet);
  const { sessionsById, scheduleBySubId } = computeTalkSchedule_(submissions, sessions);
  const sched = scheduleBySubId[subId] || {
    Slot_label: '99',
    Start_HHMM: '0000',
    Time_range: '',
    Session_ID: String(rowObj.Session_ID || '0').trim(),
    Session_Name: 'Session ' + String(rowObj.Session_ID || '0').trim(),
    Day: '',
  };
  const sess = sessionsById[sched.Session_ID] || {
    Session_ID: sched.Session_ID,
    Session_Name: sched.Session_Name,
    Day: sched.Day,
    Start_time: '09:00',
  };

  // Build standardized, Windows/Mac/Linux-safe, chronologically sortable filename:
  // e.g. 05_1141_Splitt_REC-YES_EF27-091.pptx  or  02_0912_Novakova_NO-REC_AV_EF27-014.pdf
  const recTag = recConsent === 'YES' ? 'REC-YES' : 'NO-REC';
  const avTag = hasAudioVideo ? '_AUDIO-VIDEO' : '';
  const cleanSurname = asciiSlug_(rowObj.Last_name);
  const basePrefix = sched.Slot_label + '_' + (sched.Start_HHMM || '0000') + '_' + cleanSurname + '_' + recTag + avTag;

  const rootFolder = getOrCreateSlidesRootFolder_();
  const sessionFolder = getOrCreateSessionFolder_(rootFolder, sess);
  const archivedCount = archiveExistingSpeakerFiles_(sessionFolder, subId);

  let savedFilename = '';
  let savedFileUrl = '';

  if (fileBase64) {
    const extMatch = origName.match(/\.([A-Za-z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : '';
    if (SLIDE_UPLOAD_CONFIG.allowedExtensions.indexOf(ext) < 0) {
      throw new Error('Unsupported file extension ".' + ext + '". Please upload a .pdf or .pptx file.');
    }
    savedFilename = basePrefix + '_' + subId + '.' + ext;
    const mimeType = String(body.Mime_type || '').trim() || MimeType.OCTET_STREAM;
    const bytes = Utilities.base64Decode(fileBase64);
    const blob = Utilities.newBlob(bytes, mimeType, savedFilename);
    const driveFile = sessionFolder.createFile(blob);
    savedFileUrl = driveFile.getUrl();
  } else {
    savedFilename = basePrefix + '_EXTERNAL-LINK_' + subId + '.txt';
    const infoText = [
      'ECOFLOR 2027 – External Presentation Link (large file / video)',
      '==============================================================',
      'Submission ID:     ' + subId,
      'Speaker:           ' + rowObj.First_name + ' ' + rowObj.Last_name,
      'Title:             ' + rowObj.Title,
      'Session:           Session ' + sched.Session_ID + ' – ' + sched.Session_Name + ' (' + sched.Day + ', ' + sched.Time_range + ')',
      'Recording consent: ' + (recConsent === 'YES' ? 'YES – Record talk' : 'NO – DO NOT RECORD'),
      'Embedded audio/video: ' + (hasAudioVideo ? 'Yes' : 'No'),
      'Speaker notes:     ' + (speakerNotes || 'None'),
      '',
      'DOWNLOAD LINK:',
      externalUrl,
    ].join('\n');
    sessionFolder.createFile(savedFilename, infoText, MimeType.PLAIN_TEXT);
    savedFileUrl = externalUrl;
  }

  const colMap = ensureSlideTrackingColumns_(subSheet);
  const uploadedStamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  subSheet.getRange(targetRowNum, colMap.Recording_consent).setValue(recConsent);
  subSheet.getRange(targetRowNum, colMap.Has_audio_video).setValue(hasAudioVideo ? 'Yes' : 'No');
  subSheet.getRange(targetRowNum, colMap.Slide_filename).setValue(savedFilename);
  subSheet.getRange(targetRowNum, colMap.Slide_file_url).setValue(savedFileUrl);
  subSheet.getRange(targetRowNum, colMap.Slides_uploaded_at).setValue(uploadedStamp);
  subSheet.getRange(targetRowNum, colMap.Speaker_slide_notes).setValue(speakerNotes);
  SpreadsheetApp.flush();

  // Send polite confirmation receipt to speaker (non-fatal if email quota is low)
  sendSlideReceiptEmail_(rowObj, sched, {
    savedFilename: savedFilename,
    recConsent: recConsent,
    hasAudioVideo: hasAudioVideo,
    speakerNotes: speakerNotes,
    isReplacement: archivedCount > 0,
    externalUrl: externalUrl,
  });

  return {
    ok: true,
    Submission_ID: subId,
    Slide_filename: savedFilename,
    Recording_consent: recConsent,
    Has_audio_video: hasAudioVideo ? 'Yes' : 'No',
    Slides_uploaded_at: uploadedStamp,
    Replaced_previous: archivedCount > 0,
    Session_folder: sessionFolder.getName(),
  };
}

function sendSlideReceiptEmail_(r, sched, info) {
  try {
    if (!r.Email) return;
    const recText = info.recConsent === 'YES'
      ? 'YES – You granted permission to record your talk'
      : 'NO – Your talk will NOT be recorded';
    const uploadLink = SLIDE_UPLOAD_CONFIG.uploadPageUrl + '?id=' + encodeURIComponent(r.Submission_ID);
    const subject = 'ECOFLOR 2027 – Presentation received (' + r.Submission_ID + ')';
    const lines = [
      'Dear ' + r.First_name + ',',
      '',
      'thank you! Your presentation for ECOFLOR 2027 has been received' +
        (info.isReplacement ? ' (replacing your previous upload).' : '.'),
      '',
      '  Submission ID:        ' + r.Submission_ID,
      '  Title:                ' + formatTitleText_(r.Title),
      '  Session:              Session ' + sched.Session_ID + ': ' + sched.Session_Name,
      '  Scheduled slot:       ' + [sched.Day, sched.Time_range].filter(Boolean).join(', ') + ' (Slot #' + sched.Slot_label + ')',
      '  Filed as:             ' + info.savedFilename,
      '  Recording permission: ' + recText,
      '  Embedded audio/video: ' + (info.hasAudioVideo ? 'Yes' : 'No'),
    ];
    if (info.speakerNotes) {
      lines.push('  Notes for AV team:    ' + info.speakerNotes);
    }
    lines.push(
      '',
      'Need to upload an updated version or change your recording preference? Simply use the same link anytime before ' + SLIDE_UPLOAD_CONFIG.deadlineLabel + ':',
      uploadLink,
      '',
      'Best wishes,',
      'The ECOFLOR 2027 Organising Team',
      '',
      '------------------------------------------------------------------------',
      'Contact: ' + CONFIG.replyTo + ' (simply reply to this email)'
    );
    MailApp.sendEmail({
      to: r.Email,
      replyTo: CONFIG.replyTo,
      name: 'ECOFLOR 2027',
      subject: subject,
      body: lines.join('\n'),
    });
  } catch (err) {
    Logger.log('Slide receipt email warning for ' + r.Submission_ID + ': ' + err);
  }
}

// ── POCKET GUIDE: PRIVACY-SAFE SPEAKER Q&A RELAY & PERSONAL NOTES EXPORT ────
// Allows attendees using `pocket.html` on their phones to:
//   1. Send a question or note to any presenter (`action: 'messageSpeaker'`)
//      without ever exposing speaker email addresses in the public HTML/JSON.
//      Sets `Reply-To` to the attendee's email so speakers can reply 1-on-1.
//   2. Email their own saved schedule & personal notes (`action: 'emailMyNotes'`)
//      to themselves at the end of the conference.

const PLENARY_SPEAKERS_LOOKUP = {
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

function isValidEmailSimple_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function checkRateLimit_(bucketKey, maxPerHour, dupKey) {
  try {
    const cache = CacheService.getScriptCache();
    if (!cache) return;
    if (dupKey && cache.get(dupKey)) {
      throw new Error('This message was just sent — please wait a minute before sending another message to the same speaker.');
    }
    const current = Number(cache.get(bucketKey) || '0');
    if (current >= maxPerHour) {
      throw new Error('Hourly message limit reached for this email address. Please try again later.');
    }
    cache.put(bucketKey, String(current + 1), 3600);
    if (dupKey) cache.put(dupKey, '1', 60);
  } catch (err) {
    if (String(err.message || err).indexOf('limit') >= 0 || String(err.message || err).indexOf('just sent') >= 0) {
      throw err;
    }
    // Ignore transient CacheService errors
  }
}

function handleMessageSpeaker_(ss, body) {
  // Silent honeypot trap for bots
  if (body && String(body.Website_hp || '').trim() !== '') {
    return { ok: true };
  }

  const rawId = String(body.Submission_ID || '').trim().toUpperCase();
  const senderName = cleanLine_(body.Sender_name || '');
  const senderEmail = String(body.Sender_email || '').trim();
  const messageRaw = String(body.Message || '').replace(/\r\n?/g, '\n').trim();
  const sendCopy = Boolean(body.Send_copy);

  if (!rawId) throw new Error('Missing contribution ID.');
  if (senderName.length < 2 || senderName.length > 100) {
    throw new Error('Please enter your name (2–100 characters).');
  }
  if (!isValidEmailSimple_(senderEmail)) {
    throw new Error('Please enter a valid email address so the speaker can reply to you.');
  }
  if (messageRaw.length < 5) {
    throw new Error('Please write a slightly longer question or note (at least 5 characters).');
  }
  if (messageRaw.length > 3000) {
    throw new Error('Message is too long (maximum 3,000 characters).');
  }

  let target = null;
  if (PLENARY_SPEAKERS_LOOKUP[rawId]) {
    target = PLENARY_SPEAKERS_LOOKUP[rawId];
  } else {
    const subId = normalizeSubmissionId_(rawId);
    const subSheet = ss.getSheetByName('Submissions');
    const submissions = sheetToObjects_(subSheet);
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
      Final_format: row.Final_format === 'Poster' ? 'Poster presentation' : (row.Final_format === 'Rising Star' ? 'Rising Stars talk' : 'Oral presentation'),
      Title: row.Title,
    };
  }

  const emailKey = senderEmail.toLowerCase();
  checkRateLimit_(
    'pk_msg_hr_' + emailKey,
    15,
    'pk_msg_dup_' + emailKey + '_' + target.Submission_ID
  );

  if (MailApp.getRemainingDailyQuota() <= 5) {
    throw new Error('The conference email relay has reached its daily quota. Please try again tomorrow or speak with the presenter on-site.');
  }

  const cleanTitleText = formatTitleText_(target.Title);
  const cleanTitleHtml = formatTitleHtml_(target.Title);
  const msgHtml = escapeHtmlEmail_(messageRaw).replace(/\n/g, '<br>');

  const subjectToSpeaker = 'ECOFLOR 2027 – Question/Note from ' + senderName + ' (' + target.Submission_ID + ')';
  const htmlToSpeaker =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14.5px;line-height:1.55;color:#1A2B2B;max-width:640px;">' +
    '<p>Dear ' + escapeHtmlEmail_(target.First_name) + ',</p>' +
    '<p><strong>' + escapeHtmlEmail_(senderName) + '</strong> (<a href="mailto:' + escapeHtmlEmail_(senderEmail) + '" style="color:#2A8A8A;">' + escapeHtmlEmail_(senderEmail) + '</a>) ' +
    'sent you a question / note via the <strong>ECOFLOR 2027 Pocket Guide</strong> regarding your ' + escapeHtmlEmail_(target.Final_format) + ':<br>' +
    '<em>“' + cleanTitleHtml + '”</em> (' + escapeHtmlEmail_(target.Submission_ID) + '):</p>' +
    '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:13px 16px;margin:16px 0;white-space:normal;">' +
    msgHtml +
    '</div>' +
    '<p style="font-size:13.5px;color:#3E5252;">💡 <strong>To answer ' + escapeHtmlEmail_(senderName) + ' directly</strong>, simply click <strong>Reply</strong> on this email (replies go straight to <code>' + escapeHtmlEmail_(senderEmail) + '</code>).</p>' +
    '<hr style="border:none;border-top:1px solid #D5E2E2;margin:20px 0 10px;">' +
    '<div style="font-size:12px;color:#5A6E6E;">Sent via the <a href="' + ACCEPTANCE_EMAIL_CONFIG.websiteUrl + 'pocket.html" style="color:#2A8A8A;">ECOFLOR 2027 Pocket Guide</a> · 3–6 February 2027, Prague</div>' +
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
    '-- ECOFLOR 2027 Pocket Guide (' + ACCEPTANCE_EMAIL_CONFIG.websiteUrl + 'pocket.html)',
  ].join('\n');

  MailApp.sendEmail({
    to: target.Email,
    replyTo: senderEmail,
    name: senderName + ' (via ECOFLOR 2027)',
    subject: subjectToSpeaker,
    body: textToSpeaker,
    htmlBody: htmlToSpeaker,
  });

  // Optional confirmation copy to sender — intentionally DOES NOT include speaker's email address
  if (sendCopy && MailApp.getRemainingDailyQuota() > 5) {
    const copySubject = 'Copy of your ECOFLOR 2027 message to ' + target.Display_name + ' (' + target.Submission_ID + ')';
    const copyText = [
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
    ].join('\n');
    MailApp.sendEmail({
      to: senderEmail,
      replyTo: CONFIG.replyTo,
      name: 'ECOFLOR 2027 Pocket Guide',
      subject: copySubject,
      body: copyText,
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
  if (body && String(body.Website_hp || '').trim() !== '') {
    return { ok: true };
  }
  const recipientEmail = String(body.Recipient_email || '').trim();
  const notesText = String(body.Notes_text || '').replace(/\r\n?/g, '\n').trim();

  if (!isValidEmailSimple_(recipientEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!notesText) {
    throw new Error('You do not have any saved talks or personal notes to export yet.');
  }
  if (notesText.length > 40000) {
    throw new Error('Notes export exceeds maximum email size — please use Download .txt / Copy instead.');
  }

  checkRateLimit_('pk_notes_hr_' + recipientEmail.toLowerCase(), 5, '');

  if (MailApp.getRemainingDailyQuota() <= 5) {
    throw new Error('Daily email quota reached — please use the Copy or Download button right next to Email.');
  }

  MailApp.sendEmail({
    to: recipientEmail,
    replyTo: CONFIG.replyTo,
    name: 'ECOFLOR 2027 Pocket Guide',
    subject: 'My ECOFLOR 2027 Saved Schedule & Personal Notes',
    body: notesText,
  });

  return { ok: true };
}
