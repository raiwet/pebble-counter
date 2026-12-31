# What's changed

The newest version is first. The second number goes up with each important change. Smaller fixes in between aren't listed. Versions before 0.10 were numbered afterwards.

## 1.4 (2026-12-31)

- Each sheet in the Excel file is now a table, so formulas read as names (`Counts[Total]`) instead of cell addresses. They also stay right when a sheet is sorted.
- The Excel file's Form page can show both samples when two have the same number.

## 1.3 (2026-12-30)

- With a mouse, a lithology's description now opens with a double-click on its name, so a stray click doesn't open it. On a phone it's still one tap, and with the keyboard it's Enter.

## 1.2 (2026-12-30)

- On a phone, the bar at the bottom is gone, which leaves more room to count. A menu button beside Undo opens the sample list, with the current sample at the top. Below the list are arrows to go up or down a sample, and New sample.

## 1.1 (2026-12-30)

- Importing samples reads the date collected from the sample number, such as Name_2026_07_13_1442 or Name_20260823_1213, if the file has no date for it. A tick box in Import turns this off. Importing the same list again fills in the date for samples that don't have one.

## 1.0 (2026-12-30)

The first complete version. What's new is mostly out of sight:

- The tool can be open in several tabs at once, and each keeps what the others do. Before, the tab that saved last could undo the rest.
- Damaged data on a device no longer stops the tool from opening. It uses the other copy it keeps, or gives you the damaged one to download.
- If something goes wrong, it says so, says the counts are safe, and has details to pass on.
- A sync that never gets an answer lets go after a minute and a half and tries again.
- Text that starts with = stays text in the Google Sheet and in CSV files.
- A date that can't be read is left blank rather than stopping an import.
- The code is in src/, split by topic with readable names, and HANDOVER.md explains how to run a copy of the tool somewhere else.

Since 0.18: pop-ups opened from the project menu go back to it, reloading comes back to where you were, the sample pop-up on a phone matches the list on a computer, and links to the tool have a picture.

## 0.18 (2026-12-30)

- A sample can be deleted from the Count page, with the trash can below Mark as completed. The next sample then opens.

## 0.17 (2026-12-30)

- Double-click a project to open its settings, in Setup or in the project list, and again in Setup to close them. On a phone, tap it in Setup. The edit buttons are gone.
- Double-click a sample under Needs attention to open it, or tap it on a phone.

## 0.16 (2026-12-30)

- Print, undo, archive, delete, edit, hide, show and close are icons. Rest the mouse on one to see its name.
- Hidden samples stay in the Samples list in a fainter colour, and are left out of Count, Summary and printouts.

## 0.15 (2026-12-30)

- Each sample has a date collected, usually from an import, and a date logged, which fills in when counting starts. Both can be edited, and both are in the Google Sheet, Excel, CSV and printouts. An imported column called Date is now read as the date collected.
- The filter takes several people at once and any two dates, by either date.
- Samples can be hidden from the lists, Summary and printouts without deleting them. Double-click a sample to open it, or tap it on a phone.
- Printouts leave out the header and footer the browser adds.

## 0.14 (2026-12-30)

- Samples can be filtered by who logged them, and by year or month. Count, Summary, printing and CSV downloads follow the filter, and each shows that it's on with a button to clear it.
- One sample, the ones you picked, or all of them can be downloaded as a CSV from the Count page.
- Mark as completed replaces both Finish and go to next sample and That's all. It sets the sample's full number to its count and stays on that sample.
- The Samples list is simpler, with the name of whoever logged it under the number. The coordinates pin is beside the sample number.

## 0.13 (2026-12-30)

- Summary has a map. Each sample with coordinates is a dot, sized and shaded by its share of the lithology you pick. The background is a street map, a topographic map or a plain grid, which also stands in when there's no internet.
- The Samples table has headings that stay in view and sort, and an empty row always waits at the end of the lithology list.

## 0.12 (2026-12-30)

- A sample with fewer pebbles than the target can be marked as all counted, with That's all or by finishing it. Its count is then its full number, and it isn't listed as unfinished.
- Projects ticked in the project list are archived or deleted straight away, without choosing them again.

## 0.11 (2026-12-30)

- Samples can be sorted by number or date, or dragged into any order, several at once. The list beside Count and the arrows follow it, and so do exports. Each project keeps its own order.
- On a computer, the sample list and the breakdown can be resized by dragging the line beside them.
- Imports read UTM zones such as 13V from the datum column, and degrees, minutes and seconds.
- Projects can be deleted from the project list as well as Setup.

## 0.10 (2026-12-30)

- Shortcuts now show only the ones for the tab you're on. The keyboard button is on every tab.
- Projects you're working in have an Active label, one for each if several are showing.
- Nine lithologies from the 2025 program were added, then Mafic volcanic was grouped with Dark fine-grained mafic and Rusted became Oxidized. That leaves eight new ones: Felsic volcanic, Gneiss, Intermediate volcanic, Oxidized, Quartz syenite, Quartz vein, Schist and Tonalite.
- Weathered is now Weathered/rotten.
- The version number is in Setup and links here.

## 0.9 (2026-12-30)

- Lithologies are reordered by dragging handles on a computer, several at once.
- Projects can be edited from the project list, and are sorted A to Z.
- The two rows that couldn't be read on the paper form were removed.

## 0.8 (2026-12-30)

- Setup lists every project, to edit, archive or delete.
- Samples can have coordinates, typed in or imported, as UTM or latitude and longitude.
- One Import takes lists, tables and workbooks. One Export takes any projects, in one file or a file each.
- Samples save to a Google Sheet or an Excel file, one or the other.

## 0.7 (2026-12-30)

- Projects: each has its own samples, prefix and target. They can be switched, compared and archived.
- Archived projects have their own tabs in the Google Sheet, so they don't slow syncing.

## 0.6 (2026-12-30)

- The counting table is a heat map.
- A shortcuts pop-up, and tips in the Guide.

## 0.5 (2026-12-30)

- Print layouts for a sample, the sample list and the summary.
- Arrow keys work in the table, and several samples can be picked and deleted.

## 0.4 (2026-12-29)

- A layout for computers, with the sample list on the left and the breakdown on the right.

## 0.3 (2026-12-29)

- Saving moved to Setup, and samples save by themselves.
- Comment reminders, for lithologies that need one.

## 0.2 (2026-12-29)

- A Summary of all samples, and a Guide.

## 0.1 (2026-12-29)

- Counting by lithology and shape, on a phone or a computer, with or without a connection.
- Syncing through a Google Sheet, and Excel files.
