# Google Ads Bulk Upload Script - Setup & Usage Instructions

## Prerequisites

Before using this script, ensure you have:

- [ ] Google Ads Scripts enabled in your account
- [ ] Manager (MCC) account access (if managing multiple accounts)
- [ ] Edit access to the Google Sheet

---

## Step 1: Set Up the Google Sheet

### Create Required Tabs

Your spreadsheet must contain these exact tab names:

```
┌────────────────────┐
│ config and counts  │  ← Configuration settings
├────────────────────┤
│ cmpns              │  ← Campaign data
├────────────────────┤
│ adgrs to upload    │  ← Ad group data
├────────────────────┤
│ kws to upload      │  ← Keyword data
├────────────────────┤
│ rsas to upload     │  ← RSA data
└────────────────────┘
```

### Configure the `config and counts` Tab

Set up your configuration in cells A1:B10:

```
┌─────────────────────────────────────┬─────────────────┐
│ A                                   │ B               │
├─────────────────────────────────────┼─────────────────┤
│ Customer ID Mode (OFF/ON):          │ ON              │
│ Customer ID:                        │ 123-456-7890    │
│ Notification Email Mode (OFF/ON):   │ ON              │
│ Notification email:                 │ you@email.com   │
│ Campaign Module (OFF/ON):           │ ON              │
│ Ad Group Module (OFF/ON):           │ ON              │
│ Keyword Module (OFF/ON):            │ ON              │
│ RSA Module (OFF/ON):                │ ON              │
│ Refresh in real time (OFF/ON):      │ OFF             │
└─────────────────────────────────────┴─────────────────┘
```

> **⚠️ Important:** Labels in Column A must match exactly (including colons and spaces)

---

## Step 2: Prepare Your Data

### Campaign Data (`cmpns` tab)

**Required Headers (Row 1):**
```
Campaign | Action | Customer Id | Campaign type | Budget | EU political ads | Campaign status | Campaign Uploaded Check Box
```

`EU political ads` must be `Yes` or `No`. Google rejects new campaigns that don't say whether they contain European Union political advertising. The example below leaves the column out to save space.

**Example Data:**
```
┌──────────────────┬────────┬──────────────┬───────────────┬────────┬─────────────────┬─────────────────────────────┐
│ Campaign         │ Action │ Customer Id  │ Campaign type │ Budget │ Campaign status │ Campaign Uploaded Check Box │
├──────────────────┼────────┼──────────────┼───────────────┼────────┼─────────────────┼─────────────────────────────┤
│ Brand - Q1 2025  │ ADD    │ 123-456-7890 │ Search        │ 50     │ PAUSED          │ FALSE                       │
│ Generic - Q1     │ ADD    │ 123-456-7890 │ Search        │ 100    │ PAUSED          │ FALSE                       │
└──────────────────┴────────┴──────────────┴───────────────┴────────┴─────────────────┴─────────────────────────────┘
```

### Ad Group Data (`adgrs to upload` tab)

**Required Headers:**
```
Campaign | Ad group | Status | Bid | Uploaded
```

**Example Data:**
```
┌──────────────────┬─────────────────┬────────┬──────┬──────────┐
│ Campaign         │ Ad group        │ Status │ Bid  │ Uploaded │
├──────────────────┼─────────────────┼────────┼──────┼──────────┤
│ Brand - Q1 2025  │ Brand - Core    │ PAUSED │ 1.50 │ FALSE    │
│ Brand - Q1 2025  │ Brand - Misspell│ PAUSED │ 1.25 │ FALSE    │
│ Generic - Q1     │ Generic - Main  │ PAUSED │ 2.00 │ FALSE    │
└──────────────────┴─────────────────┴────────┴──────┴──────────┘
```

### Keyword Data (`kws to upload` tab)

**Required Headers:**
```
Campaign | Ad group | Keyword | Match type | Bid | Status | Uploaded
```

**Example Data:**
```
┌──────────────────┬─────────────────┬─────────────────┬────────────┬──────┬────────┬──────────┐
│ Campaign         │ Ad group        │ Keyword         │ Match type │ Bid  │ Status │ Uploaded │
├──────────────────┼─────────────────┼─────────────────┼────────────┼──────┼────────┼──────────┤
│ Brand - Q1 2025  │ Brand - Core    │ acme widgets    │ exact      │ 2.00 │ ENABLED│ FALSE    │
│ Brand - Q1 2025  │ Brand - Core    │ acme widget     │ phrase     │ 1.75 │ ENABLED│ FALSE    │
│ Generic - Q1     │ Generic - Main  │ buy widgets     │ broad      │ 3.00 │ PAUSED │ FALSE    │
└──────────────────┴─────────────────┴─────────────────┴────────────┴──────┴────────┴──────────┘
```

**Match Type Reference:**
- `exact` → Creates `[keyword]`
- `phrase` → Creates `"keyword"`
- `broad` → Creates `keyword`, with no symbols

### RSA Data (`rsas to upload` tab)

**Required Headers:**
```
Campaign | Ad group | Final URL | h1 | h2 | h3 | ... | h15 | d1 | d2 | d3 | d4 | p1 | p2 | Status | Uploaded
```

**Example Data:**
```
┌─────────────────┬───────────────┬─────────────────────────┬──────────────────┬──────────────────┬──────────────────┬─────────────────────────────┬─────────────────────────────┬───────┬───────┬────────┬──────────┐
│ Campaign        │ Ad group      │ Final URL               │ h1               │ h2               │ h3               │ d1                          │ d2                          │ p1    │ p2    │ Status │ Uploaded │
├─────────────────┼───────────────┼─────────────────────────┼──────────────────┼──────────────────┼──────────────────┼─────────────────────────────┼─────────────────────────────┼───────┼───────┼────────┼──────────┤
│ Brand - Q1 2025 │ Brand - Core  │ https://www.acme.com    │ Official Acme    │ Shop Now         │ Free Shipping    │ Premium widgets since 1999. │ Order today, ships tomorrow.│ Shop  │ Deals │ PAUSED │ FALSE    │
└─────────────────┴───────────────┴─────────────────────────┴──────────────────┴──────────────────┴──────────────────┴─────────────────────────────┴─────────────────────────────┴───────┴───────┴────────┴──────────┘
```

---

## Step 3: Install the Script

1. Open Google Ads
2. Navigate to **Tools & Settings** → **Bulk Actions** → **Scripts**
3. Click **+ New Script**
4. Delete any existing code
5. Paste the entire script
6. Update the `SPREADSHEET_URL` variable at the top:

```javascript
var SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit';
```

7. Click **Save**
8. Name your script (e.g., "Bulk Campaign Builder")

---

## Step 4: Authorize the Script

1. Click **Preview** or **Run**
2. A permission dialog will appear
3. Click **Review Permissions**
4. Select your Google account
5. Click **Allow**

Required permissions:
- Google Ads account access
- Google Sheets access
- Email sending (for notifications)

---

## Step 5: Run the Script

### Manual Execution

1. Open the script in Google Ads Scripts
2. Click **Run**
3. Monitor the **Logs** panel for progress

### Scheduled Execution

1. Click **Schedule**
2. Set frequency (hourly, daily, weekly)
3. Choose specific time
4. Click **Save**

---

## Execution Flow Diagram

```
START
  │
  ▼
┌─────────────────────────┐
│ Read Configuration      │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│ Customer ID Mode = ON?  │──No──► Use current account
└───────────┬─────────────┘
            │Yes
            ▼
┌─────────────────────────┐
│ Select target account   │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│ Campaign Module = ON?   │──No──► Skip campaigns
└───────────┬─────────────┘
            │Yes
            ▼
┌─────────────────────────┐
│ Process Campaigns       │
│ (CSV Bulk Upload)       │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│ Wait 2 minutes          │
│ (Campaign propagation)  │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│ Ad Group Module = ON?   │──No──► Skip ad groups
└───────────┬─────────────┘
            │Yes
            ▼
┌─────────────────────────┐
│ Process Ad Groups       │
│ (Direct API)            │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│ Keyword Module = ON?    │──No──► Skip keywords
└───────────┬─────────────┘
            │Yes
            ▼
┌─────────────────────────┐
│ Process Keywords        │
│ (Direct API)            │
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│ RSA Module = ON?        │──No──► Skip RSAs
└───────────┬─────────────┘
            │Yes
            ▼
┌─────────────────────────┐
│ Process RSAs            │
│ (Direct API)            │
└───────────┬─────────────┘
            │
            ▼
          END
```

---

## Troubleshooting

### Common Errors & Solutions

| Error Message | Cause | Solution |
|---------------|-------|----------|
| `Spreadsheet not found` | Invalid URL | Verify SPREADSHEET_URL is correct |
| `Config sheet not found` | Wrong tab name | Ensure tab is named exactly `config and counts` |
| `Campaign not found` | Campaign doesn't exist | Run Campaign Module first, wait for propagation |
| `Ad group not found` | Ad group doesn't exist | Run Ad Group Module before Keywords/RSAs |
| `Budget must be greater than 0` | Invalid budget | Enter a positive number in Budget column |
| `EU political ads must be Yes or No` | Empty or other value | Fill in the `EU political ads` column |
| `RSA Final URL missing` | Empty landing page | Enter the ad's landing page in `Final URL` |
| `No account found for Customer ID` | Wrong ID format | Use format `123-456-7890` with dashes |

### Log Level Reference

| Prefix | Meaning |
|--------|---------|
| `[INFO]` | Normal operation message |
| `[WARNING]` | Non-critical issue, processing continues |
| `[ERROR]` | Critical issue, row/operation skipped |

---

## Best Practices

### Before Running

- [ ] Set all campaigns to `PAUSED` status initially
- [ ] Double-check Customer IDs
- [ ] Verify campaign names match exactly across all tabs
- [ ] Ensure all "Uploaded" checkboxes are `FALSE` for new items

### Module Execution Order

Always run modules in this order for new account builds:

```
1. Campaigns (wait 2+ minutes after completion)
2. Ad Groups
3. Keywords
4. RSAs
```

### Batch Sizes

For large uploads, consider:
- Max ~50 campaigns per run
- Max ~500 ad groups per run
- Max ~1000 keywords per run
- Max ~200 RSAs per run

### Re-running After Errors

If the script fails mid-execution:
1. Check which rows have `Uploaded = TRUE`
2. Fix any data issues in remaining rows
3. Re-run the script (it will skip already-uploaded items)

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────────────────┐
│                    QUICK REFERENCE                          │
├─────────────────────────────────────────────────────────────┤
│ SHEET TABS:                                                 │
│   • config and counts  - Settings                           │
│   • cmpns              - Campaigns                          │
│   • adgrs to upload    - Ad Groups                          │
│   • kws to upload      - Keywords                           │
│   • rsas to upload     - RSAs                               │
├─────────────────────────────────────────────────────────────┤
│ STATUS VALUES:                                              │
│   • ENABLED  - Active                                       │
│   • PAUSED   - Inactive (default)                           │
│   • REMOVED  - Deleted                                      │
├─────────────────────────────────────────────────────────────┤
│ MATCH TYPES:                                                │
│   • exact    → [keyword]                                    │
│   • phrase   → "keyword"                                    │
│   • broad    → keyword                                      │
├─────────────────────────────────────────────────────────────┤
│ DATE FORMAT:                                                │
│   • YYYY-MM-DD (preferred)                                  │
│   • YYYYMMDD (accepted)                                     │
│   • Any parseable date string                               │
├─────────────────────────────────────────────────────────────┤
│ RSA LIMITS:                                                 │
│   • Headlines: h1-h15 (max 15)                              │
│   • Descriptions: d1-d4 (max 4)                             │
│   • Paths: p1, p2                                           │
└─────────────────────────────────────────────────────────────┘
```
