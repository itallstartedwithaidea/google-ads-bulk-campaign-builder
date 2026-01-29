/**
 * Google Ads Bulk Uploader Script
 * 
 * Automates bulk creation of campaigns, ad groups, keywords, and RSAs
 * from a Google Sheets spreadsheet.
 * 
 * @version 1.0.0
 * @license MIT
 */

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * URL of the Google Sheet containing upload data
 * Update this with your own spreadsheet URL
 */
var SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit';

// =============================================================================
// MAIN FUNCTION
// =============================================================================

function main() {
  try {
    Logger.log("[INFO] Script started.");

    var spreadsheet = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    if (!spreadsheet) throw new Error("Spreadsheet not found.");

    var configSheet = spreadsheet.getSheetByName("config and counts");
    if (!configSheet) throw new Error("Config sheet not found: config and counts");

    var config = readConfig(configSheet);

    var customerIds = [];
    if (config.customerIdMode === 'ON') {
      if (!config.customerId) throw new Error("Customer ID Mode is ON but no Customer ID provided.");
      customerIds = config.customerId.split(",").map(function(id) { return id.trim(); });
    } else {
      customerIds = [''];
    }

    var customerId = customerIds[0] || '';
    if (customerId) {
      Logger.log("[INFO] Operating on Customer ID: " + customerId);
      // Switch to the selected client account if running under MCC
      var accountIterator = AdsManagerApp.accounts().withIds([customerId]).get();
      if (accountIterator.hasNext()) {
        var account = accountIterator.next();
        AdsManagerApp.select(account);
        Logger.log("[INFO] Successfully selected account: " + customerId);
      } else {
        Logger.log("[ERROR] No account found for Customer ID: " + customerId);
        return; // Cannot proceed without correct account selection
      }
    }

    var existingCampaigns = [];
    var campaignsCreated = 0;

    // Process Campaigns
    if (config.campaignModule === 'ON') {
      existingCampaigns = listExistingCampaigns();
      campaignsCreated = processCampaigns(spreadsheet, existingCampaigns, customerId);

      if (campaignsCreated === 0) {
        Logger.log("[WARNING] No new campaigns processed while Campaign Module is ON.");
        if (config.notificationEmailMode === 'ON' && config.notificationEmail) {
          MailApp.sendEmail(config.notificationEmail, 
                            "No New Campaigns Uploaded",
                            "The script ran but no new campaigns were uploaded.");
          Logger.log("[INFO] Notification email sent regarding no new campaigns.");
        }
      }

      if (campaignsCreated > 0) {
        Logger.log("[INFO] Waiting 2 minutes for campaigns to be recognized...");
        Utilities.sleep(120000); // Wait 2 minutes
        existingCampaigns = listExistingCampaigns();
      }

    } else {
      Logger.log("[INFO] Campaign Module is OFF. Skipping campaign processing.");
      existingCampaigns = listExistingCampaigns();
    }

    // Process Ad Groups directly
    if (config.adGroupModule === 'ON') {
      processAdGroupsDirect(spreadsheet, existingCampaigns, customerId);
    } else {
      Logger.log("[INFO] Ad Group Module is OFF. Skipping ad group processing.");
    }

    // Process Keywords directly
    if (config.keywordModule === 'ON') {
      processKeywordsDirect(spreadsheet, existingCampaigns, customerId);
    } else {
      Logger.log("[INFO] Keyword Module is OFF. Skipping keyword processing.");
    }

    // Process RSAs directly
    if (config.rsaModule === 'ON') {
      processRSAsDirect(spreadsheet, existingCampaigns, customerId);
    } else {
      Logger.log("[INFO] RSA Module is OFF. Skipping RSA processing.");
    }

    Logger.log("[INFO] Script finished.");
  } catch (e) {
    Logger.log("[ERROR] Error in main function: " + e.message + "\nStack Trace:\n" + e.stack);
  }
}

// =============================================================================
// CONFIGURATION FUNCTIONS
// =============================================================================

/**
 * Reads configuration from the config sheet
 * @param {Sheet} sheet - The configuration sheet
 * @returns {Object} Configuration object
 */
function readConfig(sheet) {
  var values = sheet.getRange("A1:B10").getValues();
  var config = {};
  for (var i = 0; i < values.length; i++) {
    var key = values[i][0];
    var val = values[i][1];
    if (key && val !== undefined) {
      switch (key) {
        case 'Customer ID Mode (OFF/ON):':
          config.customerIdMode = val;
          break;
        case 'Customer ID:':
          config.customerId = val;
          break;
        case 'Notification Email Mode (OFF/ON):':
          config.notificationEmailMode = val;
          break;
        case 'Notification email:':
          config.notificationEmail = val;
          break;
        case 'Campaign Module (OFF/ON):':
          config.campaignModule = val;
          break;
        case 'Ad Group Module (OFF/ON):':
          config.adGroupModule = val;
          break;
        case 'Keyword Module (OFF/ON):':
          config.keywordModule = val;
          break;
        case 'RSA Module (OFF/ON):':
          config.rsaModule = val;
          break;
        case 'Refresh in real time (OFF/ON):':
          config.refreshMode = val;
          break;
      }
    }
  }
  return config;
}

// =============================================================================
// CAMPAIGN FUNCTIONS
// =============================================================================

/**
 * Lists all existing campaigns in the account
 * @returns {Array} Array of campaign objects with name and status
 */
function listExistingCampaigns() {
  try {
    Logger.log("[INFO] Scanning all campaigns...");
    var campaignIterator = AdsApp.campaigns()
      .withCondition("Status IN ['ENABLED', 'PAUSED']")
      .get();

    var campaignData = [];
    while (campaignIterator.hasNext()) {
      var campaign = campaignIterator.next();
      campaignData.push({
        'Campaign Name': campaign.getName(),
        'Status': campaign.isEnabled() ? 'Enabled' : 'Paused'
      });
    }
    Logger.log("[INFO] Existing campaigns: " + JSON.stringify(campaignData, null, 2));
    return campaignData;
  } catch (e) {
    Logger.log("[ERROR] Error while listing campaigns: " + e.message + "\nStack:\n" + e.stack);
    return [];
  }
}

/**
 * Processes campaign uploads from the spreadsheet
 * @param {Spreadsheet} spreadsheet - The data spreadsheet
 * @param {Array} existingCampaigns - List of existing campaigns
 * @param {string} customerId - Target customer ID
 * @returns {number} Number of campaigns created
 */
function processCampaigns(spreadsheet, existingCampaigns, customerId) {
  var sheet = spreadsheet.getSheetByName("cmpns");
  if (!sheet) {
    Logger.log("[WARNING] cmpns sheet not found. Cannot process campaigns.");
    return 0;
  }

  var dataEntries = getSheetData(sheet);
  dataEntries = dataEntries.filter(entry => {
    return entry.rowData['Campaign'] && entry.rowData['Action'] && entry.rowData['Customer Id'];
  });

  Logger.log("[INFO] Number of campaigns to process: " + dataEntries.length);

  var existingNamesSet = new Set(existingCampaigns.map(c => normalizeString(c['Campaign Name'])));
  var campaignsCreated = 0;

  dataEntries.forEach(entry => {
    try {
      var rowData = entry.rowData;
      var sheetRow = entry.sheetRow;
      var sheetCampaignName = normalizeString(rowData['Campaign']);

      if (rowData['Campaign Uploaded Check Box'] === true) {
        Logger.log("[INFO] Skipping row " + sheetRow + ": Campaign already uploaded (" + rowData['Campaign'] + ").");
        return;
      }

      if (existingNamesSet.has(sheetCampaignName)) {
        Logger.log("[INFO] Skipping row " + sheetRow + ": Campaign already exists in Google Ads (" + rowData['Campaign'] + ").");
        return;
      }

      validateCampaignData(rowData);
      rowData['Customer ID'] = customerId || rowData['Customer Id'];

      addCampaign(rowData);
      markUploaded(sheet, entry.headers, sheetRow, 'Campaign Uploaded Check Box');
      campaignsCreated++;
      existingNamesSet.add(sheetCampaignName);
    } catch (e) {
      Logger.log("[ERROR] Error processing campaign in row " + entry.sheetRow + ": " + e.message);
    }
  });

  return campaignsCreated;
}

/**
 * Adds a campaign via bulk CSV upload
 * @param {Object} data - Campaign data object
 */
function addCampaign(data) {
  var upload = AdsApp.bulkUploads().newCsvUpload([
    'Campaign', 'Campaign type', 'Networks', 'Budget', 'Budget type', 'Bid strategy type', 'Location',
    'Start date', 'End date', 'Ad rotation', 'Delivery method', 'Targeting method', 'Exclusion method',
    'Device preferences', 'Ad schedule', 'Campaign URL options', 'Language', 'Dynamic Search Ads settings',
    'Shopping settings', 'App campaign settings', 'Video campaign settings', 'Frequency caps', 'IP exclusions',
    'Content exclusions', 'Audience settings', 'Tracking template', 'Custom parameters', 'Final URL suffix',
    'Negative keywords', 'Campaign labels', 'Campaign status', 'Enhanced CPC', 'Target CPA', 'Target ROAS',
    'Maximize conversions', 'Conversion tracking settings', 'Mobile bid adjustment', 'Desktop bid adjustment',
    'Tablet bid adjustment', 'Impression share target', 'Shared budget', 'Ad group creation', 'Customer ID'
  ], { moneyInMicros: false });

  upload.append(data);
  try {
    upload.apply();
    Logger.log("[INFO] Campaign added: " + data['Campaign']);
    Utilities.sleep(5000);
  } catch (e) {
    Logger.log("[ERROR] Bulk upload failed for campaign: " + data['Campaign'] + " - " + e.message);
    throw e;
  }
}

/**
 * Validates required campaign data
 * @param {Object} data - Campaign data object
 */
function validateCampaignData(data) {
  if (!data['Campaign']) throw new Error("Campaign name is missing.");
  if (!data['Campaign type']) throw new Error("Campaign type missing.");
  if (!data['Budget'] || data['Budget'] <= 0) throw new Error("Budget must be greater than 0.");
  if (data['Start date']) data['Start date'] = parseDate(data['Start date']);
  if (data['End date']) data['End date'] = parseDate(data['End date']);
}

// =============================================================================
// AD GROUP FUNCTIONS
// =============================================================================

/**
 * Processes ad group uploads directly via API
 * @param {Spreadsheet} spreadsheet - The data spreadsheet
 * @param {Array} existingCampaigns - List of existing campaigns
 * @param {string} customerId - Target customer ID
 */
function processAdGroupsDirect(spreadsheet, existingCampaigns, customerId) {
  var sheet = spreadsheet.getSheetByName("adgrs to upload");
  if (!sheet) {
    Logger.log("[WARNING] adgrs to upload sheet not found. Skipping ad groups.");
    return;
  }

  var dataEntries = getSheetData(sheet);
  dataEntries = dataEntries.filter(entry => entry.rowData['Campaign'] && entry.rowData['Ad group']);

  Logger.log("[INFO] Number of ad groups to process: " + dataEntries.length);

  var existingNamesSet = new Set(existingCampaigns.map(c => normalizeString(c['Campaign Name'])));

  dataEntries.forEach(entry => {
    var d = entry.rowData;
    if (d['Uploaded'] === true) {
      Logger.log("[INFO] Skipping row " + entry.sheetRow + ": Ad group already uploaded (" + d['Ad group'] + ").");
      return;
    }

    var campaignNameNorm = normalizeString(d['Campaign']);
    if (!existingNamesSet.has(campaignNameNorm)) {
      Logger.log("[WARNING] Cannot upload Ad Group: Campaign \"" + d['Campaign'] + "\" not found. Skipping.");
      return;
    }

    var campaign = findCampaignByName(d['Campaign']);
    if (!campaign) {
      Logger.log("[WARNING] Campaign not found for Ad Group creation: " + d['Campaign']);
      return;
    }

    try {
      validateAdGroupData(d);
      var adGroup = findAdGroupByName(campaign, d['Ad group']);
      if (!adGroup) {
        var adGroupOperation = campaign.newAdGroupBuilder()
          .withName(d['Ad group'])
          .withStatus(mapStatus(d['Status']))
          .withCpc(parseFloat(d['Bid']) || 1.0)
          .build();
        adGroup = adGroupOperation.getResult();
        Logger.log("[INFO] Ad group created: " + d['Ad group']);
      } else {
        Logger.log("[INFO] Ad group exists: " + d['Ad group']);
      }

      markUploaded(sheet, entry.headers, entry.sheetRow, 'Uploaded');
    } catch (e) {
      Logger.log("[ERROR] Error processing ad group in row " + entry.sheetRow + ": " + e.message);
    }
  });
}

/**
 * Validates required ad group data
 * @param {Object} data - Ad group data object
 */
function validateAdGroupData(data) {
  if (!data['Ad group']) throw new Error("Ad group name is missing.");
}

// =============================================================================
// KEYWORD FUNCTIONS
// =============================================================================

/**
 * Processes keyword uploads directly via API
 * @param {Spreadsheet} spreadsheet - The data spreadsheet
 * @param {Array} existingCampaigns - List of existing campaigns
 * @param {string} customerId - Target customer ID
 */
function processKeywordsDirect(spreadsheet, existingCampaigns, customerId) {
  var sheet = spreadsheet.getSheetByName("kws to upload");
  if (!sheet) {
    Logger.log("[WARNING] kws to upload sheet not found. Skipping keywords.");
    return;
  }

  var dataEntries = getSheetData(sheet);
  dataEntries = dataEntries.filter(entry => entry.rowData['Campaign'] && entry.rowData['Ad group'] && entry.rowData['Keyword']);

  Logger.log("[INFO] Number of keywords to process: " + dataEntries.length);

  var existingNamesSet = new Set(existingCampaigns.map(c => normalizeString(c['Campaign Name'])));

  dataEntries.forEach(entry => {
    var d = entry.rowData;
    if (d['Uploaded'] === true) {
      Logger.log("[INFO] Skipping row " + entry.sheetRow + ": Keyword already uploaded (" + d['Keyword'] + ").");
      return;
    }

    var campaignNameNorm = normalizeString(d['Campaign']);
    if (!existingNamesSet.has(campaignNameNorm)) {
      Logger.log("[WARNING] Cannot upload Keyword: Campaign \"" + d['Campaign'] + "\" not found. Skipping.");
      return;
    }

    var campaign = findCampaignByName(d['Campaign']);
    if (!campaign) {
      Logger.log("[WARNING] Campaign not found for Keyword creation: " + d['Campaign']);
      return;
    }

    var adGroup = findAdGroupByName(campaign, d['Ad group']);
    if (!adGroup) {
      Logger.log("[WARNING] Ad group not found for Keyword creation: " + d['Ad group']);
      return;
    }

    try {
      validateKeywordData(d);

      var matchTypeMap = { 'broad': '+', 'phrase': '"', 'exact': '[' };
      var symbol = matchTypeMap[(d['Match type'] || '').toLowerCase()] || '';
      var keywordText = symbol ? symbol + d['Keyword'] + (symbol === '+' ? '' : symbol) : d['Keyword'];

      // KeywordBuilder doesn't support status; create first, then pause/remove if needed
      var kwOperation = adGroup.newKeywordBuilder()
        .withText(keywordText)
        .withCpc(parseFloat(d['Bid']) || 1.0)
        .build();
      var kw = kwOperation.getResult();
      var mappedStatus = mapStatus(d['Status']);
      if (mappedStatus === "PAUSED") {
        kw.pause();
      } else if (mappedStatus === "REMOVED") {
        kw.remove();
      }

      Logger.log("[INFO] Keyword added: " + d['Keyword']);
      markUploaded(sheet, entry.headers, entry.sheetRow, 'Uploaded');
    } catch (e) {
      Logger.log("[ERROR] Error processing keyword in row " + entry.sheetRow + ": " + e.message);
    }
  });
}

/**
 * Validates required keyword data
 * @param {Object} data - Keyword data object
 */
function validateKeywordData(data) {
  if (!data['Keyword']) throw new Error("Keyword is missing.");
}

/**
 * Checks if a keyword already exists in an ad group
 * @param {AdGroup} adGroup - The ad group to check
 * @param {string} keywordText - The keyword text to find
 * @returns {boolean} True if keyword exists
 */
function keywordExists(adGroup, keywordText) {
  var it = adGroup.keywords().withCondition("Text = '" + keywordText + "'").get();
  return it.hasNext();
}

// =============================================================================
// RSA FUNCTIONS
// =============================================================================

/**
 * Processes RSA uploads directly via API
 * @param {Spreadsheet} spreadsheet - The data spreadsheet
 * @param {Array} existingCampaigns - List of existing campaigns
 * @param {string} customerId - Target customer ID
 */
function processRSAsDirect(spreadsheet, existingCampaigns, customerId) {
  var sheet = spreadsheet.getSheetByName("rsas to upload");
  if (!sheet) {
    Logger.log("[WARNING] rsas to upload sheet not found. Skipping RSAs.");
    return;
  }

  var dataEntries = getSheetData(sheet);
  dataEntries = dataEntries.filter(entry => entry.rowData['Campaign'] && entry.rowData['Ad group']);

  Logger.log("[INFO] Number of RSAs to process: " + dataEntries.length);

  var existingNamesSet = new Set(existingCampaigns.map(c => normalizeString(c['Campaign Name'])));

  dataEntries.forEach(entry => {
    var d = entry.rowData;

    if (d['Uploaded'] === true) {
      Logger.log("[INFO] Skipping row " + entry.sheetRow + ": RSA already uploaded.");
      return;
    }

    var campaignNameNorm = normalizeString(d['Campaign']);
    if (!existingNamesSet.has(campaignNameNorm)) {
      Logger.log("[WARNING] Cannot upload RSA: Campaign \"" + d['Campaign'] + "\" not found. Skipping.");
      return;
    }

    var campaign = findCampaignByName(d['Campaign']);
    if (!campaign) {
      Logger.log("[WARNING] Campaign not found for RSA creation: " + d['Campaign']);
      return;
    }

    var adGroup = findAdGroupByName(campaign, d['Ad group']);
    if (!adGroup) {
      Logger.log("[WARNING] Ad group not found for RSA creation: " + d['Ad group']);
      return;
    }

    try {
      validateRSAData(d);

      var adBuilder = adGroup.newAd().responsiveSearchAdBuilder().withFinalUrl(d['Final URL'] || 'https://www.example.com');
      for (var i = 1; i <= 15; i++) {
        var h = d['h' + i] || '';
        if (h) adBuilder = adBuilder.addHeadline(h);
      }
      for (var j = 1; j <= 4; j++) {
        var desc = d['d' + j] || '';
        if (desc) adBuilder = adBuilder.addDescription(desc);
      }
      if (d['p1']) adBuilder = adBuilder.withPath1(d['p1']);
      if (d['p2']) adBuilder = adBuilder.withPath2(d['p2']);
      if (d['Tracking template']) adBuilder = adBuilder.withTrackingTemplate(d['Tracking template']);
      if (d['Final URL suffix']) adBuilder = adBuilder.withFinalUrlSuffix(d['Final URL suffix']);

      // RSA builder does not support status pre-build
      var adOperation = adBuilder.build();
      var ad = adOperation.getResult();
      var mappedStatus = mapStatus(d['Status']);
      if (mappedStatus === "PAUSED") {
        ad.pause();
      } else if (mappedStatus === "REMOVED") {
        ad.remove();
      }

      Logger.log("[INFO] RSA added for Campaign: " + d['Campaign'] + ", Ad group: " + d['Ad group']);
      markUploaded(sheet, entry.headers, entry.sheetRow, 'Uploaded');
    } catch (e) {
      Logger.log("[ERROR] Error processing RSA in row " + entry.sheetRow + ": " + e.message);
    }
  });
}

/**
 * Validates required RSA data
 * @param {Object} data - RSA data object
 */
function validateRSAData(data) {
  if (!data['Campaign']) throw new Error("RSA Campaign name missing.");
  if (!data['Ad group']) throw new Error("RSA Ad group missing.");
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Normalizes a string for comparison (lowercase, trimmed)
 * @param {string} str - String to normalize
 * @returns {string} Normalized string
 */
function normalizeString(str) {
  return (str || '').trim().toLowerCase();
}

/**
 * Maps status string to valid Google Ads status
 * @param {string} status - Input status string
 * @returns {string} Valid status (ENABLED, PAUSED, or REMOVED)
 */
function mapStatus(status) {
  var s = (status || '').trim().toUpperCase();
  var allowed = ["ENABLED", "PAUSED", "REMOVED"];
  return allowed.indexOf(s) >= 0 ? s : "PAUSED";
}

/**
 * Finds a campaign by name
 * @param {string} name - Campaign name to find
 * @returns {Campaign|null} Campaign object or null
 */
function findCampaignByName(name) {
  var it = AdsApp.campaigns().withCondition("Name = '" + name + "'").get();
  return it.hasNext() ? it.next() : null;
}

/**
 * Finds an ad group by name within a campaign
 * @param {Campaign} campaign - Parent campaign
 * @param {string} adGroupName - Ad group name to find
 * @returns {AdGroup|null} Ad group object or null
 */
function findAdGroupByName(campaign, adGroupName) {
  var it = campaign.adGroups().withCondition("Name = '" + adGroupName + "'").get();
  return it.hasNext() ? it.next() : null;
}

/**
 * Reads all data from a sheet into structured format
 * @param {Sheet} sheet - Sheet to read from
 * @returns {Array} Array of entry objects with rowData, headers, and sheetRow
 */
function getSheetData(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    Logger.log("[INFO] No data rows found in " + sheet.getName());
    return [];
  }

  var headerRow = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rawData = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();

  var data = rawData.map(function(row, index) {
    var rowData = {};
    for (var i = 0; i < headerRow.length; i++) {
      rowData[headerRow[i]] = row[i];
    }
    return {
      rowData: rowData,
      headers: headerRow,
      sheetRow: index + 2
    };
  });
  return data;
}

/**
 * Marks a row as uploaded by setting checkbox to true
 * @param {Sheet} sheet - Sheet containing the row
 * @param {Array} headers - Header row array
 * @param {number} sheetRow - Row number to update
 * @param {string} uploadColName - Name of the upload checkbox column
 */
function markUploaded(sheet, headers, sheetRow, uploadColName) {
  var colIndex = headers.indexOf(uploadColName) + 1;
  if (colIndex > 0) {
    sheet.getRange(sheetRow, colIndex).setValue(true);
  }
}

/**
 * Parses various date formats into YYYY-MM-DD
 * @param {string|Date} date - Date to parse
 * @returns {string} Date in YYYY-MM-DD format
 */
function parseDate(date) {
  if (!date) throw new Error("Date is empty.");

  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  if (/^\d{8}$/.test(date)) {
    return date.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  }

  var parsedDate = new Date(date);
  if (isNaN(parsedDate.getTime())) {
    throw new Error("Invalid date format: " + date);
  }
  return Utilities.formatDate(parsedDate, "GMT", "yyyy-MM-dd");
}
