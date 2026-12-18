/**
 * ECOFLOR 2027 — Pre-Conference Workshop Google Form, Live Seat-Cap Trigger & Batch Emails
 * ========================================================================================
 * 100% STANDALONE & SAFE:
 *   - Runs in its own project at https://script.google.com under `stencj@natur.cuni.cz`.
 *
 * QUICK FUNCTIONS:
 *   • `upgradeExistingFormDesign()`         — Updates your existing form IN PLACE into 4 separate,
 *                                             clean visual cards (keeps the exact same Form URL & IDs!)
 *                                             and highlights "💻 Bring your own laptop for full participation"
 *                                             on Workshop 2 (YOLO + SEPPI/BioCLIP 2) & Workshop 3 (Meta-analysis).
 *   • `createWorkshopGoogleFormAndTrigger()`— Creates the form & trigger from scratch (or upgrades if it exists).
 *   • `sendWorkshopEmailsPreview()`         — Sends 3 sample emails ONLY to `stencj@natur.cuni.cz`.
 *   • `sendWorkshopEmailsLIVE()`            — Sends personalised emails to all 120 active participants.
 *   • `refreshFormSeatCountsManually()`     — Re-syncs seat counters after manual edits in `Workshop_Registrations`.
 */

const WS_CONFIG = {
  spreadsheetId: '1Bteqfwar_brI1vX9S5TOdTiFa-sOn9uMuxG4dkG8Bco',
  registrationsTab: 'Workshop_Registrations',
  senderName: 'ECOFLOR 2027',
  replyTo: 'ecoflor2027@googlegroups.com',
  previewRecipient: 'stencj@natur.cuni.cz',
  sentColumnHeader: 'Workshop_email_sent',
  deadlineText: 'Sunday 10 January 2027 (23:59 CET)',
  websiteUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/',
  workshopsSectionUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/#workshops',
  programmeUrl: 'https://pollination-ecology-group.github.io/ECOFLOR2027/#programme',
  whatsappUrl: 'https://chat.whatsapp.com/KCycNVzqLEm1orgBQGjrQ2',
  discordUrl: 'https://discord.gg/YCXbyRmUX5',
  blueskyUrl: 'https://bsky.app/profile/ecoflor.bsky.social',
  instagramUrl: 'https://www.instagram.com/ecoflor2027',
};

const WORKSHOPS = [
  {
    code: 'W1',
    cardTitle: '🔬 Workshop 1 — Pollinators for Non-Entomologists',
    shortLabel: 'Workshop 1: Pollinators for Non-Entomologists (Tadeáš Ryšan)',
    fullTitle: 'Workshop 1: Pollinators for Non-Entomologists',
    leaders: 'Tadeáš Ryšan',
    capacity: 25,
    needsLaptop: false,
    prerequisites: 'No laptop or prior entomological background required — all insect specimens and identification keys are provided on-site.',
    cardBody:
      '👤 Leader: Tadeáš Ryšan   ·   👥 Capacity: 25 participants   ·   🕙 10:00–13:00\n' +
      '🧰 Equipment: All specimens and identification keys provided on-site (no laptop needed).\n\n' +
      'Designed primarily for pollination researchers without a background in entomology. You will explore the morphological diversity and diagnostic characters of major insect pollinator groups (Hymenoptera, Diptera, Coleoptera, and Lepidoptera) and practice using a simplified key on real specimens to sort floral visitors into taxonomic or functional categories for ecological analyses.',
  },
  {
    code: 'W2',
    cardTitle: '🤖 Workshop 2 — AI & Computer Vision: YOLO Tracking & SEPPI / BioCLIP 2',
    shortLabel: 'Workshop 2: AI & Computer Vision — YOLO + SEPPI / BioCLIP 2 (2×25 rotating, attend both · 💻 bring own laptop)',
    fullTitle: 'Workshop 2: AI & Computer Vision for Pollination Ecology — YOLO Visual Tracking & the SEPPI / BioCLIP 2 Camera Workflow',
    leaders: 'Jakub Štenc (Part A) · Filip Bužleta & Jana Jersáková (Part B)',
    capacity: 50,
    isRotating: true,
    needsLaptop: true,
    prerequisites: '💻 IMPORTANT: Please bring your own laptop/computer (with R and RStudio installed) for full hands-on participation.',
    cardBody:
      '👤 Leaders: Jakub Štenc (Part A, 90 min) · Filip Bužleta & Jana Jersáková (Part B, 90 min)\n' +
      '👥 Capacity: 50 participants (two rotating groups of 25 swapping at 11:30 — everyone attends BOTH 90-min parts!)\n' +
      '💻 BRING YOUR OWN COMPUTER: Participants should bring their own laptop (with R & RStudio installed) for full hands-on participation.\n\n' +
      '▸ Part A — Basic Introduction to YOLO & Visual Analytical Tools (Jakub Štenc, 90 min):\n' +
      'Automated object counting, pollinator detection, and movement tracking from images and video using the YOLO framework, with practical pipelines to jumpstart your own projects.\n\n' +
      '▸ Part B — Automated Pollinator Monitoring with SEPPI & BioCLIP 2 (Filip Bužleta & Jana Jersáková, 90 min):\n' +
      'Hands-on processing of field images from AI camera traps — taxon identification with BioCLIP 2 using geographic/taxonomic filters, manual verification in a dedicated interface, and building plant–pollinator networks in R.',
  },
  {
    code: 'W3',
    cardTitle: '📊 Workshop 3 — Meta-analysis in Pollination Ecology: From Study Design to Synthesis',
    shortLabel: 'Workshop 3: Meta-analysis in Pollination Ecology (Liam Kendall · 💻 bring own laptop)',
    fullTitle: 'Workshop 3: Meta-analysis in Pollination Ecology: From Study Design to Synthesis',
    leaders: 'Liam Kendall (Lund University)',
    capacity: 15,
    needsLaptop: true,
    prerequisites: '💻 IMPORTANT: Please bring your own laptop/computer (with R and RStudio installed) for full hands-on participation. Basic R knowledge recommended; no prior meta-analysis experience required.',
    cardBody:
      '👤 Leader: Liam Kendall (Lund University)   ·   👥 Capacity: 15 participants   ·   🕙 10:00–13:00\n' +
      '💻 BRING YOUR OWN COMPUTER: Participants should bring their own laptop (with R & RStudio installed) for full hands-on participation. Basic R recommended; no prior meta-analysis experience needed.\n\n' +
      'Introduces the practical steps of an ecological meta-analysis using a global synthesis of daytime vs. nighttime pollination (https://doi.org/10.1111/ele.70036) as a case study: developing a question, finding and extracting data, choosing effect sizes, handling non-independence, and avoiding common literature pitfalls.\n\n' +
      'Part of the workshop is dedicated to collectively exploring new research questions on the dataset toward a collaborative scientific publication (with co-authorship opportunities). Open to all career stages, including MSc and PhD students.',
  },
  {
    code: 'W4',
    cardTitle: '🌸 Workshop 4 — Inside the Floral Factory: Measuring Pollen & Nectar Production',
    shortLabel: 'Workshop 4: Inside the Floral Factory — Pollen & Nectar Production (Jacek Jachuła)',
    fullTitle: 'Workshop 4: Inside the Floral Factory: A Hands-On Workshop on Measuring Pollen and Nectar Production',
    leaders: 'Jacek Jachuła (National Institute of Horticultural Research, Skierniewice)',
    capacity: 15,
    needsLaptop: false,
    prerequisites: 'No laptop required — all laboratory equipment, pipettes, tubes, scales, and live flowers are provided on-site.',
    cardBody:
      '👤 Leader: Jacek Jachuła (Skierniewice)   ·   👥 Capacity: 15 participants   ·   🕙 10:00–13:00\n' +
      '🧪 Equipment: All lab materials, pipettes, tubes, analytical balance, and live flowers provided on-site (no laptop needed).\n\n' +
      'Before assessing floral food resources at the habitat or landscape scale, we start with the basics: how much nectar and pollen does a single flower produce? This hands-on laboratory workshop introduces simple, cost-effective protocols for quantifying nectar, sugar, and pollen production on live flowering plants, with practical tips and troubleshooting adaptable to virtually any plant species.',
  },
];

const CHOICE_WAITLIST_ONLY = 'Waitlist only — my preferred workshop is already [FULL] (please select it in the Waitlist question below)';
const CHOICE_NOT_ATTENDING = 'I will NOT attend a Wednesday morning workshop';

function getFormBannerDescription_() {
  return (
    '📅 Wednesday 3 February 2027 · 10:00–13:00 (Morning registration: 09:30–10:00)\n' +
    '📍 Faculty of Science, Charles University, Viničná 7, Prague\n' +
    '⏰ Registration deadline: ' + WS_CONFIG.deadlineText + ' (or earlier as seats fill)\n\n' +
    'All four parallel hands-on workshops are free of charge for registered ECOFLOR 2027 participants. Because all four run simultaneously, please choose ONE workshop below.\n\n' +
    '💻 Bring your own computer: For Workshop 2 (AI: YOLO + SEPPI/BioCLIP 2) and Workshop 3 (Meta-analysis), participants should bring their own laptop (with R & RStudio installed) for full participation.\n' +
    '📌 Priority note: Everyone must submit this form to confirm their final workshop choice. If Workshop 1 or Workshop 2 becomes full, priority on the waiting list will be given to participants who had already selected it during their initial registration in November.\n' +
    '🔄 Need to change later? Re-submit with the same email address to update and release your previous seat automatically.'
  );
}

// ── 1. UPGRADE EXISTING FORM IN PLACE (OR CREATE IF NEW) ─────────────────────

/**
 * Run this right now to upgrade your already-created form into 5 clean separate cards
 * (1 card per workshop + 1 selection card) while keeping the EXACT same Form URL & prefill IDs!
 */
function upgradeExistingFormDesign() {
  const props = PropertiesService.getScriptProperties();
  const formId = props.getProperty('WS_FORM_ID');
  if (!formId) {
    Logger.log('No existing form saved yet — creating a fresh one now...');
    createWorkshopGoogleFormAndTrigger();
    return;
  }

  const form = FormApp.openById(formId);
  form.setTitle('ECOFLOR 2027 — Pre-Conference Workshop Registration');
  form.setDescription(getFormBannerDescription_());

  // Remove any old SECTION_HEADER items without touching the 6 question items (preserves entry IDs!)
  const items = form.getItems();
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].getType() === FormApp.ItemType.SECTION_HEADER) {
      form.deleteItem(items[i]);
    }
  }

  // Insert 4 separate clean workshop cards at positions 0, 1, 2, 3 + 1 form section header at position 4!
  WORKSHOPS.forEach((w, idx) => {
    const card = form.addSectionHeaderItem();
    card.setTitle(w.cardTitle).setHelpText(w.cardBody);
    form.moveItem(card.getIndex(), idx);
  });

  const signupHeader = form.addSectionHeaderItem();
  signupHeader.setTitle('✍️ Your Details & Workshop Selection')
    .setHelpText('Please check your details below and select ONE Wednesday morning workshop (10:00–13:00).');
  form.moveItem(signupHeader.getIndex(), WORKSHOPS.length);

  // Refresh live seat choice labels (which now also show "💻 bring own laptop" on W2 & W3!)
  syncFormWorkshopChoices_();

  // Verify prefill template still matches the exact item IDs
  const emailItem = form.getItemById(Number(props.getProperty('WS_EMAIL_ITEM_ID'))).asTextItem();
  const nameItem = form.getItemById(Number(props.getProperty('WS_NAME_ITEM_ID'))).asTextItem();
  const subIdItem = form.getItemById(Number(props.getProperty('WS_SUBID_ITEM_ID'))).asTextItem();
  const prefillTemplate = form.createResponse()
    .withItemResponse(emailItem.createResponse('__EMAIL__'))
    .withItemResponse(nameItem.createResponse('__NAME__'))
    .withItemResponse(subIdItem.createResponse('__SUBID__'))
    .toPrefilledUrl();
  props.setProperty('WS_PREFILL_TEMPLATE', prefillTemplate);

  Logger.log('============================================================');
  Logger.log('UPGRADED FORM LAYOUT IN PLACE (same URLs preserved!):');
  Logger.log('  Public Form URL: ' + form.getPublishedUrl());
  Logger.log('  Form Edit URL:   ' + form.getEditUrl());
  Logger.log('Refresh the Public Form tab in your browser to see the 4 separate workshop cards!');
  Logger.log('============================================================');
}

function createWorkshopGoogleFormAndTrigger() {
  const props = PropertiesService.getScriptProperties();
  const existingFormId = props.getProperty('WS_FORM_ID');
  if (existingFormId) {
    try {
      FormApp.openById(existingFormId);
      ensureRegistrationsSheet_();
      upgradeExistingFormDesign();
      ensureFormSubmitTrigger_(FormApp.openById(existingFormId));
      return;
    } catch (_) {
      // Saved form was deleted; create a fresh one below
    }
  }

  const form = FormApp.create('ECOFLOR 2027 — Pre-Conference Workshop Registration');
  form.setDescription(getFormBannerDescription_());
  form.setRequireLogin(false);
  form.setLimitOneResponsePerUser(false);
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setShowLinkToRespondAgain(false);
  form.setAcceptingResponses(true);
  form.setConfirmationMessage(
    'Thank you! Your ECOFLOR 2027 workshop selection has been recorded. ' +
    'You will receive an automatic email confirmation of your seat (or waitlist status) within 1 minute from ECOFLOR 2027 (Reply-To: ecoflor2027@googlegroups.com).'
  );

  // 4 separate visual cards — one card per workshop!
  WORKSHOPS.forEach(w => {
    form.addSectionHeaderItem().setTitle(w.cardTitle).setHelpText(w.cardBody);
  });

  form.addSectionHeaderItem()
    .setTitle('✍️ Your Details & Workshop Selection')
    .setHelpText('Please confirm your details below and select ONE Wednesday morning workshop (10:00–13:00).');

  // Q1: Email (validated, no Google account needed)
  const emailItem = form.addTextItem();
  emailItem.setTitle('Email address')
    .setHelpText('Please enter the same email address you used when registering for ECOFLOR 2027.')
    .setRequired(true)
    .setValidation(FormApp.createTextValidation().requireTextIsEmail().build());

  // Q2: Full Name
  const nameItem = form.addTextItem();
  nameItem.setTitle('Full name (First and Last name)')
    .setRequired(true);

  // Q3: Optional Submission/Registration ID
  const subIdItem = form.addTextItem();
  subIdItem.setTitle('ECOFLOR 2027 Registration / Submission ID (optional, e.g. EF27-042)')
    .setHelpText('Pre-filled automatically if you opened the link from your email.')
    .setRequired(false);

  // Q4: Active Workshop Radio Choice (live seat-cap enforced!)
  const choiceItem = form.addMultipleChoiceItem();
  choiceItem.setTitle('Which Wednesday morning workshop would you like to attend? (10:00–13:00)')
    .setRequired(true);

  // Q5: Optional Waitlist / Backup choice
  const waitlistItem = form.addMultipleChoiceItem();
  waitlistItem.setTitle('Waitlist / backup workshop (optional — use if your first choice is already FULL)')
    .setHelpText(
      'If a confirmed participant cancels, seats are offered from the waitlist (with priority for participants who had already ticked Workshop 1 or Workshop 2 in November).'
    )
    .setChoiceValues(WORKSHOPS.map(w => w.code + ' — ' + w.fullTitle))
    .setRequired(false);

  // Q6: Optional notes
  const notesItem = form.addParagraphTextItem();
  notesItem.setTitle('Questions or notes for the workshop organisers (optional)')
    .setRequired(false);

  const prefillTemplate = form.createResponse()
    .withItemResponse(emailItem.createResponse('__EMAIL__'))
    .withItemResponse(nameItem.createResponse('__NAME__'))
    .withItemResponse(subIdItem.createResponse('__SUBID__'))
    .toPrefilledUrl();

  props.setProperties({
    WS_FORM_ID: form.getId(),
    WS_EMAIL_ITEM_ID: String(emailItem.getId()),
    WS_NAME_ITEM_ID: String(nameItem.getId()),
    WS_SUBID_ITEM_ID: String(subIdItem.getId()),
    WS_CHOICE_ITEM_ID: String(choiceItem.getId()),
    WS_WAITLIST_ITEM_ID: String(waitlistItem.getId()),
    WS_NOTES_ITEM_ID: String(notesItem.getId()),
    WS_PREFILL_TEMPLATE: prefillTemplate,
  });

  ensureRegistrationsSheet_();
  syncFormWorkshopChoices_();
  ensureFormSubmitTrigger_(form);

  Logger.log('============================================================');
  Logger.log('SUCCESS! Workshop Google Form & live seat-cap trigger ready:');
  Logger.log('  Form Edit URL:   ' + form.getEditUrl());
  Logger.log('  Public Form URL: ' + form.getPublishedUrl());
  Logger.log('  Prefill template: ' + prefillTemplate);
  Logger.log('============================================================');
}

/** Run anytime if you manually edit/delete rows in `Workshop_Registrations` to refresh live seat counters on the form. */
function refreshFormSeatCountsManually() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    rebalanceW2GroupsAndWaitlistNumbers_();
    const counts = syncFormWorkshopChoices_();
    Logger.log('Refreshed Google Form choices! Confirmed seat counts: ' + JSON.stringify(counts));
  } finally {
    lock.releaseLock();
  }
}

/** Only use if you intentionally deleted the Google Form and want to generate a brand-new one. */
function resetSavedWorkshopFormProperty() {
  PropertiesService.getScriptProperties().deleteAllProperties();
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  Logger.log('Cleared saved form ID & triggers. Run createWorkshopGoogleFormAndTrigger() to create a new form.');
}

// ── 2. ATOMIC ON-FORM-SUBMIT SEAT CAP & CONFIRMATION EMAIL HANDLER ───────────

function onWorkshopFormSubmit(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    const form = FormApp.openById(props.getProperty('WS_FORM_ID'));
    const resp = (e && e.response) ? e.response : form.getResponses().slice(-1)[0];
    if (!resp) return;

    const getAns_ = (propKey) => {
      const id = Number(props.getProperty(propKey));
      if (!id) return '';
      const ir = resp.getItemResponses().find(x => x.getItem().getId() === id);
      return ir ? String(ir.getResponse() || '').trim() : '';
    };

    const rawEmail = getAns_('WS_EMAIL_ITEM_ID');
    const emailKey = rawEmail.toLowerCase();
    const fullName = getAns_('WS_NAME_ITEM_ID').replace(/\s+/g, ' ');
    const typedSubId = normalizeSubId_(getAns_('WS_SUBID_ITEM_ID'));
    const rawChoice = getAns_('WS_CHOICE_ITEM_ID');
    const rawWaitlist = getAns_('WS_WAITLIST_ITEM_ID');
    const notes = getAns_('WS_NOTES_ITEM_ID').replace(/\s+/g, ' ');

    const ss = SpreadsheetApp.openById(WS_CONFIG.spreadsheetId);
    const regSheet = ensureRegistrationsSheet_(ss);
    const participantLookup = buildParticipantLookup_(ss);

    let matched = null;
    if (typedSubId && participantLookup.byId[typedSubId]) {
      matched = participantLookup.byId[typedSubId];
    } else if (participantLookup.byEmail[emailKey]) {
      matched = participantLookup.byEmail[emailKey];
    } else if (participantLookup.byName[fullName.toLowerCase()]) {
      matched = participantLookup.byName[fullName.toLowerCase()];
    }

    const subId = matched ? matched.Submission_ID : (typedSubId || '');
    const matchFlag = matched ? ('YES (' + matched.Submission_ID + ')') : 'UNMATCHED EMAIL — check!';
    const novPriority = matched ? matched.novPriorityLabel : 'Unknown (unmatched)';

    // Supersede any earlier active rows from this same person (frees old seat automatically!)
    const existingData = regSheet.getDataRange().getDisplayValues();
    for (let r = 1; r < existingData.length; r++) {
      const rowSubId = String(existingData[r][1] || '').trim();
      const rowEmail = String(existingData[r][2] || '').trim().toLowerCase();
      const rowStatus = String(existingData[r][8] || '').trim();
      if (rowStatus === 'Superseded') continue;
      if ((emailKey && rowEmail === emailKey) || (subId && rowSubId === subId)) {
        regSheet.getRange(r + 1, 9).setValue('Superseded').setBackground('#EEEEEE').setFontColor('#777777');
        regSheet.getRange(r + 1, 10).setValue('');
        regSheet.getRange(r + 1, 11).setValue('');
      }
    }
    SpreadsheetApp.flush();

    const counts = getConfirmedCounts_(regSheet);
    let chosenCode = parseWorkshopCode_(rawChoice);
    const waitlistCode = parseWorkshopCode_(rawWaitlist);

    let seatStatus = '';
    let finalWs = null;
    let seatNumLabel = '';
    let groupLabel = '';
    let racedToWaitlist = false;

    if (rawChoice === CHOICE_NOT_ATTENDING || chosenCode === 'NONE') {
      seatStatus = 'Not attending';
      chosenCode = 'NONE';
    } else if (rawChoice === CHOICE_WAITLIST_ONLY || !chosenCode) {
      finalWs = WORKSHOPS.find(w => w.code === waitlistCode) || null;
      chosenCode = finalWs ? finalWs.code : 'WAITLIST';
      seatStatus = 'Waitlist';
    } else {
      finalWs = WORKSHOPS.find(w => w.code === chosenCode);
      const currentTaken = counts[finalWs.code] || 0;
      if (currentTaken < finalWs.capacity) {
        seatStatus = 'Confirmed';
        const mySeatNum = currentTaken + 1;
        seatNumLabel = mySeatNum + ' / ' + finalWs.capacity;
        if (finalWs.isRotating) {
          groupLabel = (mySeatNum % 2 === 1)
            ? 'Group A (10:00 YOLO → 11:30 SEPPI/BioCLIP 2)'
            : 'Group B (10:00 SEPPI/BioCLIP 2 → 11:30 YOLO)';
        }
      } else {
        seatStatus = 'Waitlist';
        racedToWaitlist = true;
      }
    }

    const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    const wsTitleForSheet = finalWs ? finalWs.fullTitle : (seatStatus === 'Not attending' ? 'Not attending morning workshops' : rawWaitlist || rawChoice);

    regSheet.appendRow([
      stamp,
      subId,
      rawEmail,
      fullName,
      matchFlag,
      novPriority,
      chosenCode,
      wsTitleForSheet,
      seatStatus,
      groupLabel,
      seatNumLabel,
      rawWaitlist,
      notes,
      'Pending...',
    ]);
    const newRowIdx = regSheet.getLastRow();

    const statusCell = regSheet.getRange(newRowIdx, 9);
    if (seatStatus === 'Confirmed') {
      statusCell.setBackground('#D9F2E6').setFontColor('#145A32').setFontWeight('bold');
    } else if (seatStatus === 'Waitlist') {
      statusCell.setBackground('#FEF3C7').setFontColor('#92400E').setFontWeight('bold');
    } else {
      statusCell.setBackground('#F3F4F6').setFontColor('#4B5563');
    }

    const summaryInfo = rebalanceW2GroupsAndWaitlistNumbers_(regSheet, newRowIdx);
    syncFormWorkshopChoices_(regSheet);

    let mailStamp = 'Skipped (quota/invalid email)';
    if (rawEmail && MailApp.getRemainingDailyQuota() > 5) {
      sendInstantWorkshopConfirmationEmail_({
        email: rawEmail,
        firstName: matched ? matched.First_name : (fullName.split(' ')[0] || 'Colleague'),
        fullName: fullName,
        subId: subId,
        seatStatus: seatStatus,
        workshop: finalWs,
        groupLabel: summaryInfo.groupLabel || groupLabel,
        seatLabel: summaryInfo.seatLabel || seatNumLabel,
        racedToWaitlist: racedToWaitlist,
        novPriority: novPriority,
        backupWaitlist: rawWaitlist,
      });
      mailStamp = 'Sent ' + stamp;
    }
    regSheet.getRange(newRowIdx, 14).setValue(mailStamp);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

// ── 3. LIVE FORM CHOICE UPDATER & SHEET HELPERS ──────────────────────────────

function syncFormWorkshopChoices_(optRegSheet) {
  const props = PropertiesService.getScriptProperties();
  const formId = props.getProperty('WS_FORM_ID');
  const choiceItemId = Number(props.getProperty('WS_CHOICE_ITEM_ID'));
  if (!formId || !choiceItemId) throw new Error('Run createWorkshopGoogleFormAndTrigger() first.');

  const ss = SpreadsheetApp.openById(WS_CONFIG.spreadsheetId);
  const regSheet = optRegSheet || ensureRegistrationsSheet_(ss);
  const counts = getConfirmedCounts_(regSheet);

  const form = FormApp.openById(formId);
  const item = form.getItemById(choiceItemId).asMultipleChoiceItem();

  const activeChoices = [];
  const fullNames = [];
  WORKSHOPS.forEach(w => {
    const taken = counts[w.code] || 0;
    const left = Math.max(0, w.capacity - taken);
    if (left > 0) {
      activeChoices.push(w.shortLabel + ' — [' + left + ' / ' + w.capacity + ' seats available]');
    } else {
      fullNames.push(w.code + ' (' + w.fullTitle.replace(/^Workshop \d+:\s*/, '') + ')');
    }
  });

  activeChoices.push(CHOICE_WAITLIST_ONLY);
  activeChoices.push(CHOICE_NOT_ATTENDING);
  item.setChoiceValues(activeChoices);

  const fullBanner = fullNames.length
    ? '⚠️ CURRENTLY FULL (use Waitlist below): ' + fullNames.join('; ') + '.\n\n'
    : '';
  item.setHelpText(
    fullBanner +
    'Remaining seat counts update automatically after every registration. ' +
    'Once a workshop hits 0 seats, it disappears from this list. ' +
    '(💻 Reminder: Workshop 2 and Workshop 3 require bringing your own laptop for full participation.)'
  );

  return counts;
}

function ensureRegistrationsSheet_(optSs) {
  const ss = optSs || SpreadsheetApp.openById(WS_CONFIG.spreadsheetId);
  let sh = ss.getSheetByName(WS_CONFIG.registrationsTab);
  const headers = [
    'Timestamp',
    'Submission_ID',
    'Email',
    'Full_Name',
    'Matched_Conference_Registration',
    'Nov_Workshop_Priority',
    'Workshop_Code',
    'Workshop_Title',
    'Seat_Status',
    'Rotation_Group',
    'Seat_or_Waitlist_No',
    'Backup_Waitlist_Choice',
    'Notes',
    'Confirmation_Email',
  ];
  if (!sh) {
    sh = ss.insertSheet(WS_CONFIG.registrationsTab);
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold')
      .setBackground('#2A8A8A')
      .setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getConfirmedCounts_(regSheet) {
  const counts = { W1: 0, W2: 0, W3: 0, W4: 0 };
  const data = regSheet.getDataRange().getDisplayValues();
  for (let i = 1; i < data.length; i++) {
    const code = String(data[i][6] || '').trim();
    const status = String(data[i][8] || '').trim();
    if (status === 'Confirmed' && counts.hasOwnProperty(code)) {
      counts[code]++;
    }
  }
  return counts;
}

function rebalanceW2GroupsAndWaitlistNumbers_(optRegSheet, targetRowIdx) {
  const ss = SpreadsheetApp.openById(WS_CONFIG.spreadsheetId);
  const regSheet = optRegSheet || ensureRegistrationsSheet_(ss);
  const data = regSheet.getDataRange().getDisplayValues();
  const confirmedSeq = { W1: 0, W2: 0, W3: 0, W4: 0 };
  const waitlistSeq = { W1: 0, W2: 0, W3: 0, W4: 0, WAITLIST: 0 };
  let targetResult = { groupLabel: '', seatLabel: '' };

  for (let i = 1; i < data.length; i++) {
    const rowNum = i + 1;
    const code = String(data[i][6] || '').trim();
    const status = String(data[i][8] || '').trim();
    const ws = WORKSHOPS.find(w => w.code === code);

    if (status === 'Confirmed' && ws) {
      confirmedSeq[code]++;
      const n = confirmedSeq[code];
      const sLabel = n + ' / ' + ws.capacity;
      const gLabel = ws.isRotating
        ? ((n % 2 === 1)
            ? 'Group A (10:00 YOLO → 11:30 SEPPI/BioCLIP 2)'
            : 'Group B (10:00 SEPPI/BioCLIP 2 → 11:30 YOLO)')
        : '';
      if (data[i][9] !== gLabel) regSheet.getRange(rowNum, 10).setValue(gLabel);
      if (data[i][10] !== sLabel) regSheet.getRange(rowNum, 11).setValue(sLabel);
      if (rowNum === targetRowIdx) targetResult = { groupLabel: gLabel, seatLabel: sLabel };
    } else if (status === 'Waitlist') {
      const k = waitlistSeq.hasOwnProperty(code) ? code : 'WAITLIST';
      waitlistSeq[k]++;
      const wLabel = 'Waitlist #' + waitlistSeq[k];
      if (data[i][10] !== wLabel) regSheet.getRange(rowNum, 11).setValue(wLabel);
      if (rowNum === targetRowIdx) targetResult = { groupLabel: '', seatLabel: wLabel };
    }
  }
  return targetResult;
}

function ensureFormSubmitTrigger_(form) {
  const existing = ScriptApp.getProjectTriggers().some(t =>
    t.getHandlerFunction() === 'onWorkshopFormSubmit' && t.getTriggerSourceId() === form.getId()
  );
  if (!existing) {
    ScriptApp.newTrigger('onWorkshopFormSubmit').forForm(form).onFormSubmit().create();
  }
}

function parseWorkshopCode_(str) {
  const s = String(str || '').trim();
  const m = s.match(/^(?:Workshop\s*([1-4])|W([1-4]))\b/i);
  if (m) return 'W' + (m[1] || m[2]);
  return '';
}

function normalizeSubId_(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (/^EF27-\d+$/.test(s)) return 'EF27-' + s.split('-')[1].padStart(3, '0');
  if (/^\d+$/.test(s)) return 'EF27-' + s.padStart(3, '0');
  return s;
}

// ── 4. CONFERENCE PARTICIPANT & NOVEMBER PRIORITY LOOKUP ─────────────────────

function buildParticipantLookup_(ss) {
  const subSheet = ss.getSheetByName('Submissions');
  const frSheet = ss.getSheetByName('Form Responses 1');

  const novByEmail = {};
  if (frSheet && frSheet.getLastRow() >= 2) {
    const frVals = frSheet.getDataRange().getDisplayValues();
    for (let i = 1; i < frVals.length; i++) {
      const em = String(frVals[i][1] || '').trim().toLowerCase();
      if (!em) continue;
      const w1 = String(frVals[i][13] || '').trim().toLowerCase() === 'yes';
      const w2 = String(frVals[i][40] || '').trim().toLowerCase() === 'yes';
      const prev = novByEmail[em] || { w1: false, w2: false };
      novByEmail[em] = { w1: prev.w1 || w1, w2: prev.w2 || w2 };
    }
  }

  const subVals = subSheet.getDataRange().getDisplayValues();
  const headers = subVals[0].map(h => String(h).trim());
  const byId = {};
  const byEmail = {};
  const byName = {};
  const uniquePeople = [];
  const seenPersonKeys = {};

  for (let i = 1; i < subVals.length; i++) {
    const r = { _rowNum: i + 1 };
    headers.forEach((h, c) => { r[h] = String(subVals[i][c] || '').trim(); });
    if (!r.Submission_ID && !r.Email) continue;
    if (r.Status === 'Withdrawn' || r.Status === 'Rejected') continue;

    const em = r.Email.toLowerCase();
    const nov = novByEmail[em] || { w1: false, w2: false };
    let novLabel = 'No';
    let novHuman = '';
    if (nov.w1 && nov.w2) {
      novLabel = 'YES — Nov W1 + W2';
      novHuman = 'Workshop 1 (Pollinators for Non-Entomologists) and Workshop 2 (YOLO & Visual Analytical Tools)';
    } else if (nov.w1) {
      novLabel = 'YES — Nov W1';
      novHuman = 'Workshop 1 (Pollinators for Non-Entomologists)';
    } else if (nov.w2) {
      novLabel = 'YES — Nov W2';
      novHuman = 'Workshop 2 (YOLO & Visual Analytical Tools)';
    }
    r.novW1 = nov.w1;
    r.novW2 = nov.w2;
    r.hasNovPriority = nov.w1 || nov.w2;
    r.novPriorityLabel = novLabel;
    r.novHumanSummary = novHuman;
    r.Full_name = [r.First_name, r.Last_name].filter(Boolean).join(' ').trim();

    byId[r.Submission_ID.toUpperCase()] = r;
    if (em && !byEmail[em]) byEmail[em] = r;
    if (r.Full_name) byName[r.Full_name.toLowerCase()] = r;

    const pKey = [em, r.First_name.toLowerCase(), r.Last_name.toLowerCase()].join('|');
    if (em && !seenPersonKeys[pKey]) {
      seenPersonKeys[pKey] = r.Submission_ID;
      r._isPrimaryPersonRow = true;
      uniquePeople.push(r);
    } else {
      r._isPrimaryPersonRow = false;
      r._primarySubmissionId = seenPersonKeys[pKey];
    }
  }

  return { headers: headers, byId: byId, byEmail: byEmail, byName: byName, uniquePeople: uniquePeople, allActiveRows: Object.values(byId) };
}

function buildPrefilledFormUrl_(r) {
  const props = PropertiesService.getScriptProperties();
  const tpl = props.getProperty('WS_PREFILL_TEMPLATE');
  const formId = props.getProperty('WS_FORM_ID');
  if (!formId) throw new Error('Run createWorkshopGoogleFormAndTrigger() first!');
  if (!tpl) return FormApp.openById(formId).getPublishedUrl();

  const safeLast = /\d/.test(r.Last_name) ? '' : r.Last_name;
  const displayFull = [r.First_name, safeLast].filter(Boolean).join(' ').trim();

  return tpl
    .replace('__EMAIL__', encodeURIComponent(r.Email || ''))
    .replace('__NAME__', encodeURIComponent(displayFull))
    .replace('__SUBID__', encodeURIComponent(r.Submission_ID || ''));
}

// ── 5. BATCH ANNOUNCEMENT EMAILS (PREVIEW FIRST, THEN LIVE) ──────────────────

function sendWorkshopEmailsPreview() {
  sendWorkshopAnnouncementEmails_({ previewOnly: true });
}

function sendWorkshopEmailsLIVE() {
  sendWorkshopAnnouncementEmails_({ previewOnly: false });
}

function sendWorkshopAnnouncementEmails_(opts) {
  const previewOnly = Boolean(opts && opts.previewOnly);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('WS_FORM_ID')) {
    throw new Error('Please run createWorkshopGoogleFormAndTrigger() first so the Google Form exists!');
  }

  const ss = SpreadsheetApp.openById(WS_CONFIG.spreadsheetId);
  const subSheet = ss.getSheetByName('Submissions');
  const lookup = buildParticipantLookup_(ss);
  const headers = lookup.headers.slice();

  let sentColIdx = headers.indexOf(WS_CONFIG.sentColumnHeader);
  if (sentColIdx < 0 && !previewOnly) {
    sentColIdx = headers.length;
    subSheet.getRange(1, sentColIdx + 1)
      .setValue(WS_CONFIG.sentColumnHeader)
      .setFontWeight('bold')
      .setBackground('#2A8A8A')
      .setFontColor('#FFFFFF');
    headers.push(WS_CONFIG.sentColumnHeader);
  }

  if (previewOnly) {
    const target = WS_CONFIG.previewRecipient || Session.getActiveUser().getEmail();
    const samples = [
      { tag: 'Nov-W2-Priority', row: lookup.uniquePeople.find(r => r.novW2 && !r.novW1) },
      { tag: 'Nov-Both-W1+W2', row: lookup.uniquePeople.find(r => r.novW1 && r.novW2) },
      { tag: 'No-Nov-Workshop', row: lookup.uniquePeople.find(r => !r.hasNovPriority) },
    ];
    let count = 0;
    samples.forEach(s => {
      if (!s.row) return;
      const msg = buildWorkshopAnnouncementEmail_(s.row);
      MailApp.sendEmail({
        to: target,
        replyTo: WS_CONFIG.replyTo,
        name: WS_CONFIG.senderName,
        subject: '[PREVIEW: ' + s.tag + ' – ' + s.row.Submission_ID + '] ' + msg.subject,
        body: msg.textBody,
        htmlBody: msg.htmlBody,
      });
      count++;
      Logger.log('Sent preview (' + s.tag + ') for ' + s.row.Submission_ID + ' (' + s.row.First_name + ') → ' + target);
    });
    Logger.log('Preview complete! Sent ' + count + ' sample emails to ' + target +
      '. Total unique active recipients ready for LIVE run: ' + lookup.uniquePeople.length +
      ' | Remaining daily quota: ' + MailApp.getRemainingDailyQuota());
    return;
  }

  let sentCount = 0;
  let skippedCount = 0;

  for (const r of lookup.allActiveRows) {
    const alreadyVal = sentColIdx >= 0 ? String(subSheet.getRange(r._rowNum, sentColIdx + 1).getDisplayValue() || '').trim() : '';
    if (alreadyVal) {
      skippedCount++;
      continue;
    }
    if (!r._isPrimaryPersonRow) {
      subSheet.getRange(r._rowNum, sentColIdx + 1).setValue('Skipped (same person as ' + r._primarySubmissionId + ')');
      skippedCount++;
      continue;
    }

    const quota = MailApp.getRemainingDailyQuota();
    if (quota <= 5) {
      Logger.log('STOPPING SAFELY: Daily email quota low (' + quota + '). Run sendWorkshopEmailsLIVE() again tomorrow to finish.');
      break;
    }

    const msg = buildWorkshopAnnouncementEmail_(r);
    MailApp.sendEmail({
      to: r.Email,
      replyTo: WS_CONFIG.replyTo,
      name: WS_CONFIG.senderName,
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

// ── 6. EMAIL TEMPLATES (ANNOUNCEMENT + INSTANT CONFIRMATION) ─────────────────

function buildWorkshopAnnouncementEmail_(r) {
  const formUrl = buildPrefilledFormUrl_(r);
  const subject = 'ECOFLOR 2027 – Pre-Conference Workshop Registration Open (Deadline: 10 January 2027)';

  let novBannerHtml = '';
  let novBannerText = '';
  if (r.hasNovPriority) {
    novBannerHtml =
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:13px 16px;margin:16px 0;">' +
      '<strong>📌 Note on your initial registration (' + esc_(r.Submission_ID) + '):</strong><br>' +
      'In your initial conference registration, you expressed interest in <strong>' + esc_(r.novHumanSummary) + '</strong>. ' +
      'Because we have now expanded the Wednesday morning programme from two to <strong>four parallel hands-on workshops</strong> (all running simultaneously at 10:00–13:00), ' +
      '<strong>everyone wishing to attend a workshop must confirm their final selection using the form below</strong> — whether you would like to keep your original choice or switch to one of the newly added workshops. ' +
      '<em>If Workshop 1 or Workshop 2 becomes full, priority on the waiting list will be given to participants who had already selected it during their initial registration in November.</em>' +
      '</div>';
    novBannerText =
      'NOTE ON YOUR INITIAL REGISTRATION (' + r.Submission_ID + '):\n' +
      'In your initial conference registration, you expressed interest in ' + r.novHumanSummary + '. ' +
      'Because we have expanded the Wednesday morning programme from two to FOUR parallel workshops (all running 10:00–13:00), ' +
      'everyone wishing to attend a workshop must confirm their final selection using the form below — whether keeping your original choice or switching to a new workshop. ' +
      'If Workshop 1 or Workshop 2 becomes full, priority on the waiting list will be given to participants who had already selected it during their initial registration in November.\n';
  } else {
    novBannerHtml =
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:13px 16px;margin:16px 0;">' +
      '<strong>📌 Open to all registered participants (' + esc_(r.Submission_ID) + '):</strong><br>' +
      'We have expanded our pre-conference programme on Wednesday morning to <strong>four parallel hands-on workshops</strong> (free of charge for registered ECOFLOR 2027 participants). ' +
      'Even if you did not select a workshop during initial registration, you are warmly welcome to sign up for any of the four options below while seats remain available!' +
      '</div>';
    novBannerText =
      'OPEN TO ALL REGISTERED PARTICIPANTS (' + r.Submission_ID + '):\n' +
      'We have expanded our pre-conference programme on Wednesday morning to FOUR parallel hands-on workshops (free of charge). ' +
      'Even if you did not select a workshop during initial registration, you are warmly welcome to sign up while seats remain available!\n';
  }

  const htmlBody =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14.5px;line-height:1.58;color:#1A2B2B;max-width:650px;">' +
    '<p>Dear ' + esc_(r.First_name) + ',</p>' +
    '<p>Registration is now open for the <strong>four parallel pre-conference hands-on workshops</strong> at <strong>ECOFLOR 2027</strong>, taking place on <strong>Wednesday 3 February 2027, 10:00–13:00</strong> (morning workshop registration 09:30–10:00) at the Faculty of Science, Charles University, Prague.</p>' +
    novBannerHtml +
    '<p style="margin:20px 0;text-align:center;">' +
    '<a href="' + esc_(formUrl) + '" style="display:inline-block;background:#2A8A8A;color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 24px;border-radius:6px;">👉 Register for Your Workshop (Pre-filled Form)</a>' +
    '<br><span style="font-size:12.5px;color:#5A6E6E;"><strong>Deadline: ' + esc_(WS_CONFIG.deadlineText) + '</strong> (seats are limited and options close automatically once full)</span>' +
    '</p>' +
    '<div style="background:#FFFBEB;border-left:4px solid #D97706;padding:10px 14px;margin:14px 0;font-size:13.5px;">' +
    '<strong>💻 Laptop requirement for Workshops 2 &amp; 3:</strong> Participants registering for <strong>Workshop 2 (YOLO &amp; SEPPI / BioCLIP 2)</strong> or <strong>Workshop 3 (Meta-analysis)</strong> should bring their own computer/laptop (with R and RStudio installed) for full hands-on participation.' +
    '</div>' +
    '<h3 style="font-size:15.5px;color:#1A2B2B;border-bottom:2px solid #E2ECEB;padding-bottom:6px;margin-top:22px;">The 4 Parallel Workshops (Wednesday 3 February, 10:00–13:00)</h3>' +

    '<div style="background:#FAFDFC;border:1px solid #DCE8E7;border-radius:6px;padding:12px 15px;margin:12px 0;">' +
    '<div style="font-weight:bold;color:#1E6B6B;">1. Pollinators for Non-Entomologists <span style="font-weight:normal;color:#5A6E6E;">(Capacity: 25)</span></div>' +
    '<div style="font-size:13px;color:#3E5252;margin:3px 0 6px;"><strong>Leader:</strong> Tadeáš Ryšan · <em>No laptop needed (all specimens &amp; keys provided)</em></div>' +
    '<div style="font-size:13.5px;">Practical introduction to the morphological diversity and diagnostic characters of major insect pollinator groups (Hymenoptera, Diptera, Coleoptera, Lepidoptera) using simplified keys and real specimens to assign visitors to taxonomic/functional categories.</div>' +
    '</div>' +

    '<div style="background:#FAFDFC;border:1px solid #DCE8E7;border-radius:6px;padding:12px 15px;margin:12px 0;">' +
    '<div style="font-weight:bold;color:#1E6B6B;">2. AI &amp; Computer Vision for Pollination Ecology: YOLO Visual Tracking &amp; SEPPI / BioCLIP 2 Workflow <span style="font-weight:normal;color:#5A6E6E;">(Capacity: 50 — two rotating groups of 25)</span></div>' +
    '<div style="font-size:13px;color:#3E5252;margin:3px 0 6px;"><strong>Leaders:</strong> Jakub Štenc (Part A, 90 min) · Filip Bužleta &amp; Jana Jersáková (Part B, 90 min)</div>' +
    '<div style="font-size:13.5px;">Participants split into two groups of 25 that swap at 11:30 so <strong>everyone attends both 90-minute hands-on modules</strong>:<br>' +
    '• <em>Part A (YOLO &amp; Visual Analytical Tools):</em> Automated object counting, pollinator detection, and movement tracking from images/video with YOLO.<br>' +
    '• <em>Part B (SEPPI &amp; BioCLIP 2 Workflow):</em> Processing AI camera-trap field images with BioCLIP 2 taxonomic/geographic filtering, manual validation interface, and building plant–pollinator networks in R.<br>' +
    '<strong>💻 Bring your own computer/laptop (with R &amp; RStudio installed) for full participation.</strong></div>' +
    '</div>' +

    '<div style="background:#FAFDFC;border:1px solid #DCE8E7;border-radius:6px;padding:12px 15px;margin:12px 0;">' +
    '<div style="font-weight:bold;color:#1E6B6B;">3. Meta-analysis in Pollination Ecology: From Study Design to Synthesis <span style="font-weight:normal;color:#5A6E6E;">(Capacity: 15)</span></div>' +
    '<div style="font-size:13px;color:#3E5252;margin:3px 0 6px;"><strong>Leader:</strong> Liam Kendall (Lund University)</div>' +
    '<div style="font-size:13.5px;">Practical workflow of an ecological meta-analysis using a daytime vs. nighttime pollination synthesis (<a href="https://doi.org/10.1111/ele.70036" style="color:#2A8A8A;">doi:10.1111/ele.70036</a>) as a case study — study design, data extraction, effect sizes, non-independence, literature pitfalls, and collective brainstorming toward a collaborative follow-up analysis/publication. Open to all career stages.<br>' +
    '<strong>💻 Bring your own computer/laptop (with R &amp; RStudio installed) for full participation</strong> <em>(basic R recommended; no prior meta-analysis experience needed).</em></div>' +
    '</div>' +

    '<div style="background:#FAFDFC;border:1px solid #DCE8E7;border-radius:6px;padding:12px 15px;margin:12px 0;">' +
    '<div style="font-weight:bold;color:#1E6B6B;">4. Inside the Floral Factory: Measuring Pollen and Nectar Production <span style="font-weight:normal;color:#5A6E6E;">(Capacity: 15)</span></div>' +
    '<div style="font-size:13px;color:#3E5252;margin:3px 0 6px;"><strong>Leader:</strong> Jacek Jachuła (National Institute of Horticultural Research, Skierniewice) · <em>No laptop needed (all lab gear &amp; flowers provided)</em></div>' +
    '<div style="font-size:13.5px;">Hands-on laboratory workshop introducing simple, cost-effective protocols for quantifying single-flower nectar, sugar, and pollen production on live flowering plants, including practical troubleshooting and adapting methods across plant species.</div>' +
    '</div>' +

    '<p style="font-size:13.5px;color:#3E5252;">Full workshop descriptions are also available on the <a href="' + WS_CONFIG.workshopsSectionUrl + '" style="color:#2A8A8A;font-weight:bold;">ECOFLOR 2027 website</a>. Information on conference dinner payment and presentation slide uploads will follow in January.</p>' +
    '<p>We wish you peaceful winter holidays and look forward to welcoming you to Prague!<br><br>' +
    'Best wishes,<br>' +
    '<strong>The ECOFLOR 2027 Organising Team</strong></p>' +
    footerHtml_() +
    '</div>';

  const textBody = [
    'Dear ' + r.First_name + ',',
    '',
    'Registration is now open for the FOUR parallel pre-conference hands-on workshops at ECOFLOR 2027 (Wednesday 3 February 2027, 10:00–13:00; morning registration 09:30–10:00, Faculty of Science, Charles University, Prague).',
    '',
    novBannerText,
    'REGISTER HERE (pre-filled form — deadline ' + WS_CONFIG.deadlineText + '):',
    formUrl,
    '',
    'IMPORTANT LAPTOP NOTE FOR WORKSHOPS 2 & 3:',
    'Participants registering for Workshop 2 (YOLO & SEPPI/BioCLIP 2) or Workshop 3 (Meta-analysis) should bring their own computer/laptop (with R and RStudio installed) for full hands-on participation.',
    '',
    'THE 4 PARALLEL WORKSHOPS (10:00–13:00):',
    '1. Pollinators for Non-Entomologists — Leader: Tadeáš Ryšan (Capacity: 25; all specimens & keys provided)',
    '2. AI & Computer Vision: YOLO Visual Tracking (Jakub Štenc, 90 min) + SEPPI / BioCLIP 2 Camera Workflow (Filip Bužleta & Jana Jersáková, 90 min) (Capacity: 50 — two rotating groups of 25 swapping at 11:30 so everyone attends both modules; BRING YOUR OWN LAPTOP with R & RStudio for full participation)',
    '3. Meta-analysis in Pollination Ecology: From Study Design to Synthesis — Leader: Liam Kendall (Capacity: 15; BRING YOUR OWN LAPTOP with R & RStudio for full participation)',
    '4. Inside the Floral Factory: Measuring Pollen and Nectar Production — Leader: Jacek Jachuła (Capacity: 15; hands-on lab, all materials provided)',
    '',
    'Full workshop descriptions: ' + WS_CONFIG.workshopsSectionUrl,
    'Information on conference dinner payment and presentation slide uploads will follow in January.',
    '',
    'We wish you peaceful winter holidays and look forward to welcoming you to Prague!',
    '',
    'Best wishes,',
    'The ECOFLOR 2027 Organising Team',
    '',
    footerText_(),
  ].join('\n');

  return { subject: subject, htmlBody: htmlBody, textBody: textBody };
}

function sendInstantWorkshopConfirmationEmail_(info) {
  let subject = '';
  let boxHtml = '';
  let boxText = '';

  if (info.seatStatus === 'Confirmed' && info.workshop) {
    subject = 'ECOFLOR 2027 – Workshop Seat Confirmed (' + info.workshop.code + ')';
    boxHtml =
      '<p>Your seat is <strong>confirmed</strong> for the following pre-conference workshop at <strong>ECOFLOR 2027</strong>:</p>' +
      '<div style="background:#F4FAF9;border-left:4px solid #2A8A8A;padding:13px 16px;margin:16px 0;">' +
      '<div><strong>Workshop:</strong> ' + esc_(info.workshop.fullTitle) + '</div>' +
      '<div><strong>Leader(s):</strong> ' + esc_(info.workshop.leaders) + '</div>' +
      (info.groupLabel ? '<div><strong>Rotation group:</strong> ' + esc_(info.groupLabel) + ' <em>(you will attend both 90-minute modules!)</em></div>' : '') +
      '<div><strong>Date &amp; Time:</strong> Wednesday 3 February 2027, 10:00–13:00 <em>(workshop registration 09:30–10:00 at Viničná 7)</em></div>' +
      '<div><strong>Equipment / Preparation:</strong> ' + esc_(info.workshop.prerequisites) + '</div>' +
      '</div>';
    boxText = [
      'Your seat is CONFIRMED for the following pre-conference workshop at ECOFLOR 2027:',
      '  Workshop:    ' + info.workshop.fullTitle,
      '  Leader(s):   ' + info.workshop.leaders,
      info.groupLabel ? ('  Group:       ' + info.groupLabel + ' (you attend both 90-min modules)') : '',
      '  Date & Time: Wednesday 3 February 2027, 10:00–13:00 (registration 09:30–10:00 at Viničná 7)',
      '  Equipment:   ' + info.workshop.prerequisites,
    ].filter(Boolean).join('\n');
  } else if (info.seatStatus === 'Waitlist') {
    const wsName = info.workshop ? info.workshop.fullTitle : (info.backupWaitlist || 'your requested workshop');
    subject = 'ECOFLOR 2027 – Workshop Waitlist Confirmation';
    const raceNote = info.racedToWaitlist
      ? 'The final seat in your selected workshop filled moments before your form was submitted, so we have placed you directly on the waitlist. '
      : '';
    const prioNote = /^YES/i.test(info.novPriority)
      ? 'Your November workshop pre-registration priority (' + info.novPriority + ') has been recorded automatically on your waitlist entry.'
      : '';
    boxHtml =
      '<p>' + esc_(raceNote) + 'You have been recorded on the <strong>waitlist</strong> for:</p>' +
      '<div style="background:#FFFBEB;border-left:4px solid #D97706;padding:13px 16px;margin:16px 0;">' +
      '<div><strong>Waitlist workshop:</strong> ' + esc_(wsName) + '</div>' +
      '<div><strong>Position:</strong> ' + esc_(info.seatLabel) + '</div>' +
      (prioNote ? '<div><strong>Priority note:</strong> ' + esc_(prioNote) + '</div>' : '') +
      '</div>' +
      '<p>If a seat opens up (or if you would like to grab an available seat in one of the other open workshops in the meantime), you can re-submit the workshop form anytime using the same email address.</p>';
    boxText = [
      raceNote + 'You have been recorded on the WAITLIST for: ' + wsName + ' (' + info.seatLabel + ').',
      prioNote,
      'If you would prefer to claim an open seat in another workshop, simply submit the form again with the same email address.',
    ].filter(Boolean).join('\n');
  } else {
    subject = 'ECOFLOR 2027 – Workshop Preference Updated (Not Attending Morning Workshops)';
    boxHtml = '<p>Thank you for letting us know that you will <strong>not attend</strong> a Wednesday morning workshop (any previously held seat has been released for colleagues).</p>';
    boxText = 'Thank you for letting us know that you will not attend a Wednesday morning workshop (any previously held seat has been released).';
  }

  const htmlBody =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14.5px;line-height:1.58;color:#1A2B2B;max-width:640px;">' +
    '<p>Dear ' + esc_(info.firstName) + ',</p>' +
    boxHtml +
    '<p style="font-size:13.5px;color:#3E5252;">If your plans change before 10 January 2027, simply submit the workshop form again using the same email address (<code>' + esc_(info.email) + '</code>) or reply to this email so we can offer your seat to another participant.</p>' +
    '<p>Best wishes,<br><strong>The ECOFLOR 2027 Organising Team</strong></p>' +
    footerHtml_() +
    '</div>';

  const textBody = [
    'Dear ' + info.firstName + ',',
    '',
    boxText,
    '',
    'If your plans change, simply submit the workshop form again with the same email address or reply to this email.',
    '',
    'Best wishes,',
    'The ECOFLOR 2027 Organising Team',
    '',
    footerText_(),
  ].join('\n');

  MailApp.sendEmail({
    to: info.email,
    replyTo: WS_CONFIG.replyTo,
    name: WS_CONFIG.senderName,
    subject: subject,
    body: textBody,
    htmlBody: htmlBody,
  });
}

function esc_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function footerHtml_() {
  return (
    '<hr style="border:none;border-top:1px solid #D5E2E2;margin:24px 0 12px;">' +
    '<div style="font-size:12px;color:#5A6E6E;line-height:1.55;">' +
    '<strong>ECOFLOR 2027</strong> – 24th Annual Meeting of the Floral Ecology and Evolution Working Group (AEET)<br>' +
    '3–6 February 2027 · Faculty of Science, Charles University · Viničná 7, 128 00 Prague 2, Czech Republic<br>' +
    '🌐 <a href="' + WS_CONFIG.websiteUrl + '" style="color:#2A8A8A;">Website</a> · ' +
    '📅 <a href="' + WS_CONFIG.programmeUrl + '" style="color:#2A8A8A;">Programme</a> · ' +
    '💬 <a href="' + WS_CONFIG.whatsappUrl + '" style="color:#2A8A8A;">WhatsApp</a> · ' +
    '👾 <a href="' + WS_CONFIG.discordUrl + '" style="color:#2A8A8A;">Discord</a> · ' +
    '🦋 <a href="' + WS_CONFIG.blueskyUrl + '" style="color:#2A8A8A;">Bluesky</a> · ' +
    '📷 <a href="' + WS_CONFIG.instagramUrl + '" style="color:#2A8A8A;">Instagram</a><br>' +
    '✉️ Contact: <a href="mailto:' + WS_CONFIG.replyTo + '" style="color:#2A8A8A;">' + WS_CONFIG.replyTo + '</a> ' +
    '<em>(simply reply to this email)</em>' +
    '</div>'
  );
}

function footerText_() {
  return [
    '--',
    'ECOFLOR 2027 – 24th Annual Meeting of the Floral Ecology and Evolution Working Group (AEET)',
    '3–6 February 2027 · Faculty of Science, Charles University · Viničná 7, 128 00 Prague 2, Czech Republic',
    'Website: ' + WS_CONFIG.websiteUrl + ' | Workshops: ' + WS_CONFIG.workshopsSectionUrl,
    'WhatsApp: ' + WS_CONFIG.whatsappUrl + ' | Discord: ' + WS_CONFIG.discordUrl,
    'Bluesky: ' + WS_CONFIG.blueskyUrl + ' | Instagram: ' + WS_CONFIG.instagramUrl,
    'Contact: ' + WS_CONFIG.replyTo,
  ].join('\n');
}
