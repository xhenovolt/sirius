# Excel Import Format

Sirius imports student records from `.xlsx` and `.csv` files. Older `.xls` files are not accepted: open them in Excel and save them as `.xlsx` first. A file can be up to 10 MB and 20,000 rows, and only its first sheet is read. Put the column headings in the first row and put one student per row below them.

## Columns

| Column | Required | Description | Example |
| --- | --- | --- | --- |
| `student_account_no` | Yes | Student number from the school file; Sirius never generates it. Unique per school. | `JIPRA-2026-001` |
| `first_name` | Yes | Student's first name. | `Amina` |
| `last_name` | Yes | Student's last name. | `Njoroge` |
| `gender` | No | Student's gender. | `Female` |
| `class_name` | No | Student's class or grade. | `Form 2` |
| `stream` | No | Student's stream or section. | `East` |
| `student_type` | No | `DAY` or `BOARDING`, in any letter case. Other values are rejected. | `DAY` |
| `photo_url` | No | URL for the student's photo. | `https://example.com/photos/amina.jpg` |
| `parent_name` | No | Parent or guardian name. | `Mary Njoroge` |
| `parent_phone` | No | Parent or guardian phone number. | `+254700000000` |
| `fee_balance` | No | Amount owed, with digits only and up to two decimals (no commas or currency). Negative means the student is in credit. | `15000` |

The required columns are `student_account_no`, `first_name`, and `last_name`. A row is skipped during import if any required value is missing.

## Example

| student_account_no | first_name | last_name | gender | class_name | stream | student_type | photo_url | parent_name | parent_phone | fee_balance |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| JIPRA-2026-001 | Amina | Njoroge | Female | Form 2 | East | DAY | https://example.com/photos/amina.jpg | Mary Njoroge | +254700000000 | 15000 |
| JIPRA-2026-002 | Brian | Otieno | Male | Form 2 | West | BOARDING |  | Peter Otieno | +254711111111 | -2500 |

## Heading aliases

The importer also recognizes these headings. Capital letters, spaces, and punctuation do not matter, and you confirm which column is which before anything is imported.

| Standard column | Also recognized |
| --- | --- |
| `student_account_no` | Student Account Number, Student Number, Learner Number, Registration Number, Admission Number, Admission |
| `first_name` | First Name, Given Name |
| `last_name` | Last Name, Surname, Family Name |
| `gender` | Gender, Sex |
| `class_name` | Class, Class Name, Grade, Year Level |
| `stream` | Stream, Section, House |
| `student_type` | Student Type, StdType, Student Category, Type |
| `photo_url` | Photo, Profile Photo, Image URL |
| `parent_name` | Parent, Parent Name, Guardian Name |
| `parent_phone` | Parent Phone, Guardian Phone, Contact Number |
| `fee_balance` | Fee Balance, Fees Balance, Balance, Outstanding Balance |

## Import rules

- Leading and trailing spaces in cell values are removed.
- Student account numbers must be unique within the file and school. A student who already exists is matched by this number, never duplicated.
- For a student who already exists, accepting a whole row also clears details whose cell is blank or whose column is not matched. Fee balance is the exception: a blank one keeps the current balance. Accept single fields to keep the rest.
- A new student with a blank fee balance is recorded as owing nothing, which counts as cleared.
- In Excel, format student account numbers and phone numbers as text so leading zeros are kept.
- The importer previews all rows first and imports only valid rows when confirmed.
- Sirius assigns its internal student identifier independently of the imported student account number.
- The uploaded source file is retained unchanged with its SHA-256 digest. Saving staged-row edits creates a downloadable version snapshot; the original and each snapshot can be exported as XLSX or CSV from import history.
- Existing records are compared before commit. Reviewers must accept a row or choose accepted fields; rejected or unselected values are not applied. A committed batch can be rolled back only while its affected students are unchanged; rollback refuses to remove a newly imported student that already has a QR identity.
