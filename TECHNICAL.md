# Google Ads Bulk Upload Automation Script

## Overview

This Google Ads script automates the creation of Google Ads campaigns, ad groups, keywords, and Responsive Search Ads (RSAs) from a Google Sheets spreadsheet. It's designed for bulk account building and supports MCC (Manager Account) operations.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Google Sheets                            │
├─────────────┬─────────────┬─────────────┬──────────────────┤
│ config and  │   cmpns     │ adgrs to    │  kws to upload   │
│ counts      │             │ upload      │  rsas to upload  │
└──────┬──────┴──────┬──────┴──────┬──────┴────────┬─────────┘
       │             │             │               │
       ▼             ▼             ▼               ▼
┌─────────────────────────────────────────────────────────────┐
│                     Main Script                             │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │Campaign │  │Ad Group │  │Keyword  │  │  RSA    │        │
│  │Module   │  │Module   │  │Module   │  │ Module  │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
└───────┼────────────┼────────────┼────────────┼─────────────┘
        │            │            │            │
        ▼            ▼            ▼            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Google Ads API                           │
│         (Bulk Upload / Direct AdsApp Methods)               │
└─────────────────────────────────────────────────────────────┘
```

---

## Configuration Sheet Structure

The `config and counts` sheet controls script behavior:

| Row Label | Value | Description |
|-----------|-------|-------------|
| Customer ID Mode (OFF/ON): | ON/OFF | Enable MCC account selection |
| Customer ID: | 123-456-7890 | Target account ID (comma-separated for multiple) |
| Notification Email Mode (OFF/ON): | ON/OFF | Enable email notifications |
| Notification email: | email@example.com | Recipient for notifications |
| Campaign Module (OFF/ON): | ON/OFF | Process campaign uploads |
| Ad Group Module (OFF/ON): | ON/OFF | Process ad group uploads |
| Keyword Module (OFF/ON): | ON/OFF | Process keyword uploads |
| RSA Module (OFF/ON): | ON/OFF | Process RSA uploads |
| Refresh in real time (OFF/ON): | ON/OFF | Real-time refresh setting |

---

## Data Sheet Specifications

### Campaigns Sheet (`cmpns`)

| Column | Required | Description |
|--------|----------|-------------|
| Campaign | ✓ | Campaign name |
| Action | ✓ | Action type |
| Customer Id | ✓ | Target account |
| Campaign type | ✓ | Search, Display, etc. |
| Budget | ✓ | Daily budget (must be > 0) |
| EU political ads | ✓ | Yes or No. Google requires this for every new campaign |
| Budget type | | Daily |
| Bid strategy type | | Manual CPC, Target CPA, etc. |
| Networks | | Search, Display partners |
| Location | | Geographic targeting |
| Start date | | Campaign start (YYYY-MM-DD) |
| End date | | Campaign end (YYYY-MM-DD) |
| Campaign status | | ENABLED/PAUSED |
| Campaign Uploaded Check Box | | Auto-marked TRUE after upload |

### Ad Groups Sheet (`adgrs to upload`)

| Column | Required | Description |
|--------|----------|-------------|
| Campaign | ✓ | Parent campaign name |
| Ad group | ✓ | Ad group name |
| Status | | ENABLED/PAUSED/REMOVED |
| Bid | | Default CPC bid |
| Uploaded | | Auto-marked TRUE after upload |

### Keywords Sheet (`kws to upload`)

| Column | Required | Description |
|--------|----------|-------------|
| Campaign | ✓ | Parent campaign name |
| Ad group | ✓ | Parent ad group name |
| Keyword | ✓ | Keyword text |
| Match type | | broad/phrase/exact (broad if empty) |
| Bid | | Keyword-level CPC |
| Status | | ENABLED/PAUSED/REMOVED |
| Uploaded | | Auto-marked TRUE after upload |

### RSAs Sheet (`rsas to upload`)

| Column | Required | Description |
|--------|----------|-------------|
| Campaign | ✓ | Parent campaign name |
| Ad group | ✓ | Parent ad group name |
| Final URL | ✓ | Landing page URL |
| h1 - h15 | ✓ (3) | Headlines (3 to 15) |
| d1 - d4 | ✓ (2) | Descriptions (2 to 4) |
| p1, p2 | | Display path segments |
| Tracking template | | URL tracking template |
| Final URL suffix | | URL parameters |
| Status | | ENABLED/PAUSED/REMOVED |
| Uploaded | | Auto-marked TRUE after upload |

---

## Core Functions Reference

### Main Execution

| Function | Purpose |
|----------|---------|
| `main()` | Entry point; orchestrates all modules |
| `readConfig(sheet)` | Parses configuration settings |

### Campaign Operations

| Function | Purpose |
|----------|---------|
| `processCampaigns()` | Processes campaign creation via bulk upload |
| `addCampaign(data)` | Executes CSV bulk upload for single campaign |
| `validateCampaignData(data)` | Validates required campaign fields |
| `listExistingCampaigns()` | Returns all ENABLED/PAUSED campaigns |

### Ad Group Operations

| Function | Purpose |
|----------|---------|
| `processAdGroupsDirect()` | Creates ad groups via direct API |
| `validateAdGroupData(data)` | Validates ad group requirements |

### Keyword Operations

| Function | Purpose |
|----------|---------|
| `processKeywordsDirect()` | Creates keywords via direct API |
| `validateKeywordData(data)` | Validates keyword requirements |
| `formatKeyword()` | Adds the match type symbols |
| `keywordExists()` | Checks for the same keyword and match type |

### RSA Operations

| Function | Purpose |
|----------|---------|
| `processRSAsDirect()` | Creates RSAs via direct API |
| `validateRSAData(data)` | Validates RSA requirements |

### Utility Functions

| Function | Purpose |
|----------|---------|
| `findCampaignByName(name)` | Retrieves campaign object by name |
| `findAdGroupByName(campaign, name)` | Retrieves ad group within campaign |
| `getSheetData(sheet)` | Parses sheet into structured data |
| `markUploaded()` | Sets upload checkbox to TRUE |
| `escapeName(name)` | Escapes quotes in names used in conditions |
| `normalizeString(str)` | Lowercases and trims strings |
| `mapStatus(status)` | Normalizes status values |
| `parseDate(date)` | Converts dates to YYYY-MM-DD format |

---

## Processing Logic

### Duplicate Prevention

The script prevents duplicate uploads through two mechanisms:

1. **Checkbox tracking**: Each data sheet has an "Uploaded" column that gets marked `TRUE` after successful upload
2. **Existence checking**: Before creating entities, the script checks if they already exist in Google Ads

### Execution Order

```
1. Read configuration
2. Select target account (if MCC mode)
3. Process Campaigns (if enabled)
   └── Wait 2 minutes for propagation
4. Refresh campaign list
5. Process Ad Groups (if enabled)
6. Process Keywords (if enabled)
7. Process RSAs (if enabled)
```

### Match Type Formatting

Keywords are formatted based on match type:

| Match Type | Input | Output |
|------------|-------|--------|
| Broad | keyword | keyword |
| Phrase | keyword | "keyword" |
| Exact | keyword | [keyword] |

---

## Error Handling

The script implements comprehensive error handling:

- Try/catch blocks around all major operations
- Detailed logging with `[INFO]`, `[WARNING]`, `[ERROR]` prefixes
- Row-level error isolation (one bad row doesn't stop processing)
- A summary email after each run, listing what was created and every error

---

## Timing Considerations

| Event | Wait Time | Reason |
|-------|-----------|--------|
| After campaign creation | 2 minutes | Allow Google Ads to recognize new campaigns |
| After each bulk upload | 5 seconds | Rate limiting / API stability |

---

## Limitations

- Campaigns created via bulk CSV upload (limited customization)
- Ad groups, keywords, and RSAs use direct API (more flexible)
- Single account processing per execution (first ID in comma-separated list)
- No negative keyword support in current implementation
- RSA pinning not implemented

---

## Security Notes

- Spreadsheet URL is hardcoded in the script
- Requires appropriate Google Ads API permissions
- MCC access required for multi-account operations
