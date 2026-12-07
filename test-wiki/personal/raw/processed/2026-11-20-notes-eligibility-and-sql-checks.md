# Notes on eligibility files and SQL review, 2026-11-20

## Client eligibility files

- Client eligibility files arrive in several layouts, and some quirks have changed my numbers.
- One client sends full-file replacements but names them like change files.
- Some eligibility files put the subscriber's id in the dependent id column for children.
- Some clients send a termination date of the last day of the month as the first day of the next month.
- Weekend eligibility files can be partial, so a smaller file must not be treated as terminations without checking.
- Retro adds can backdate coverage by three months, and past member months then change.
- The standard eligibility layout has one row per member per coverage span, with effective and termination dates.
- The change-file layout holds adds, changes and terms since the last file, with an action code.
- The full-file layout holds every active member as of the file date.
- Action codes in change files are A for add, C for change and T for term.
- When member counts move more than 2% from month to month, the raw file counts should be compared first.
- The enrollment platform team can resend an eligibility file if one was partial.
- Most eligibility quirks show up in the first file after a plan year starts.
- Duplicate eligibility spans for one member usually come from a layout change in the middle of the year.
- Merged groups can send two eligibility files for one month during the transition.
- A quirk seen for a second client is worth promoting to the team pages.
- One client's member-months extract double counts dependents in the first month of a plan year (unconfirmed).

## SQL review checklist

- I run a checklist on every query that feeds a client-facing number.
- Claims are filtered to the latest version, or reversals are netted.
- Denied claims are excluded from cost and kept in volume only when asked.
- Member months are built with the 15th-of-month rule.
- Numerator and denominator must cover the same members and months.
- Paid and allowed amounts must be used consistently through one query.
- Date filters use paid date for paid views and service date for incurred views.
- Pharmacy is included or excluded on purpose and labelled.
- Group ids are checked against the current client list, and merged groups have two ids.
- Small-cell suppression applies to any table with member counts under 11, per the data use agreement.
- Joining claims to eligibility on member id alone duplicates rows for members with two spans.
- A left join from members to claims followed by a WHERE on a claim column turns into an inner join.
- Integer division in some engines truncates PMPM, so the values must be cast to decimal first.
- The standard date window for renewal queries is 24 complete paid months.
- Most review findings in 2026 were version filtering and join duplication.
- The checks should be re-run after any change to the date window.
- A review takes 15 to 30 minutes.
