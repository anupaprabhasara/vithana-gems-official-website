# Adding and changing stones by spreadsheet

Open **Spreadsheets** in the administration (`/admin/imports`). You can work in Excel (.xlsx) or in CSV UTF-8. Excel is safer, because the files from this page keep IDs such as `001` as text.

## Changing stones you already have

1. Under **Download your stones**, choose which ones and press **Download**.
2. Change the values. Delete the lines or columns you do not need, but keep `gem_id` and `revision`.
3. Upload the file and press **Check the file**. Nothing is changed yet.
4. Read the review. Each line shows the old and the new value. If a line has a problem, correct your file and upload it again. Nothing can be applied until every line is right.
5. Tick the box and press **Apply the changes**. Keep the page open until it has finished. If it is interrupted, open the import again and press **Continue**. No line is done twice.

Changes to published stones are visible to visitors at once.

## Adding new stones

Download an empty template (or use `templates/stones-template.xlsx`), fill in one line for each stone and upload it. `gem_id` and `name` are required. New stones always start as private drafts, so you still publish each one in the editor after checking it.

## Rules

- **A blank cell changes nothing.** To empty a value, type `[clear]`.
- Weight is in carats and sizes are in millimetres, with up to 3 decimal places. Prices have up to 2 decimal places, without commas or a currency sign. USD and LKR are never calculated from each other.
- `category` is the web address of the category, not its name. The upload page lists them, with every column and allowed value.
- `stock` is `available`, `reserved` or `sold`. A sold stone can only be changed back in the editor.
- `listing` is for information. Publish, unpublish and archive in the editor.
- `revision` protects newer work. If a stone was changed after you downloaded the file, its line is refused. Download it again.
- Photographs and reports are uploaded and approved at **Media** first. Copy the "ID for spreadsheets" shown there. `photo_ids` replaces the whole gallery. Web addresses are not accepted.
- A new origin, treatment or natural/synthetic value removes the evidence recorded for the old one. Add new evidence in the editor.
- Treatment details need a treatment. Beside a blank treatment, or `none` without evidence, visitors would not see them, so a published stone is refused.
- Formulas, macros, password protection and links to other workbooks are refused.
- A file may hold 1,000 stones and 3 MB. Split larger ones.

An apostrophe in front of a text such as `'-2` is there on purpose. It stops spreadsheet programs from treating the text as a formula, and it is removed when you upload the file.

## Saving as CSV

In Excel, choose **File, Save As, CSV UTF-8 (Comma delimited)**. Plain "CSV" damages accents and Sinhala or Tamil letters. When Excel opens a CSV file it may drop zeros at the start of an ID, so use .xlsx if your IDs or report numbers begin with zero.

## Going back

Open the finished import and press **Review undoing this import**. The review shows what would be put back. Stones that anyone changed after the import are left alone, and stones that the import added move to the archive. Their IDs stay in use there.

**Stones before the change** downloads the earlier values as a record. It does not hold private evidence, but undoing the import does bring that back.

The uploaded file and the review are kept privately with the import. A review that you never confirmed can be discarded.

## Practice files

`samples/sample-stones.csv` and `samples/sample-stones.xlsx` hold the same three made-up stones. They use the demo categories, so try them with the local database only.
