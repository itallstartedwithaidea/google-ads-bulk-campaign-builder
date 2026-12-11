# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-10

### Fixed
- Exact match keywords were sent as `[keyword[`. They are now `[keyword]`.
- Broad match keywords no longer get a `+`, a match type Google retired in 2021.
- Campaigns include the `EU political ads` answer Google now requires. Add that column to the `cmpns` tab.
- An ad with no landing page was created with `https://www.example.com`. It is now an error.
- Rows are marked as uploaded only when Google Ads created the ad group, keyword or ad.
- Names with an apostrophe or only digits no longer break the script.
- Dates no longer move back a day in time zones ahead of GMT.

### Added
- A summary email after each run, with every error.
- Keywords that already exist are skipped.
- The example sheets and license, which were only in the zip file.

## [1.0.0] - 2025-01-28

### Added
- Initial release
- Campaign creation via CSV bulk upload
- Ad group creation via direct API
- Keyword creation with match type support (exact, phrase, broad)
- RSA creation with up to 15 headlines and 4 descriptions
- MCC (Manager Account) support for multi-account operations
- Duplicate prevention via checkbox tracking and existence checking
- Email notifications for upload status
- Modular configuration (toggle each module ON/OFF)
- Comprehensive logging with INFO/WARNING/ERROR levels

### Technical Details
- Uses `AdsApp.bulkUploads()` for campaigns
- Uses direct `AdsApp` builders for ad groups, keywords, and RSAs
- 2-minute wait after campaign creation for propagation
- Row-level error isolation for fault tolerance
