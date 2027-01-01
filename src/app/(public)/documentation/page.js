import Link from "next/link";

export const metadata = { title: "Documentation | Sirius" };

const excelColumns = [
  { name: "student_account_no", required: true, description: "Student number provided by the school; Sirius never generates it.", example: "JIPRA-2026-001" },
  { name: "first_name", required: true, description: "Student's first name.", example: "Amina" },
  { name: "last_name", required: true, description: "Student's last name.", example: "Njoroge" },
  { name: "gender", required: false, description: "Student's gender.", example: "Female" },
  { name: "class_name", required: false, description: "Student's class or grade.", example: "Form 2" },
  { name: "stream", required: false, description: "Student's stream or section.", example: "East" },
  { name: "student_type", required: false, description: "DAY or BOARDING, in any letter case.", example: "DAY" },
  { name: "photo_url", required: false, description: "URL for the student's photo.", example: "https://example.com/photos/amina.jpg" },
  { name: "parent_name", required: false, description: "Parent or guardian name.", example: "Mary Njoroge" },
  { name: "parent_phone", required: false, description: "Parent or guardian phone number.", example: "+254700000000" },
  { name: "fee_balance", required: false, description: "Amount owed, digits only with up to two decimals. Negative means the student is in credit.", example: "15000" },
];

const excelAliases = [
  { column: "student_account_no", aliases: "Student Account Number, Student Number, Learner Number, Registration Number, Admission Number, Admission" },
  { column: "first_name", aliases: "First Name, Given Name" },
  { column: "last_name", aliases: "Last Name, Surname, Family Name" },
  { column: "gender", aliases: "Gender, Sex" },
  { column: "class_name", aliases: "Class, Class Name, Grade, Year Level" },
  { column: "stream", aliases: "Stream, Section, House" },
  { column: "student_type", aliases: "Student Type, StdType, Student Category, Type" },
  { column: "photo_url", aliases: "Photo, Profile Photo, Image URL" },
  { column: "parent_name", aliases: "Parent, Parent Name, Guardian Name" },
  { column: "parent_phone", aliases: "Parent Phone, Guardian Phone, Contact Number" },
  { column: "fee_balance", aliases: "Fee Balance, Fees Balance, Balance, Outstanding Balance" },
];

export default function DocumentationPage() {
  return (
    <main className="info-page">
      <div className="info-nav">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>Sirius</span></Link>
        <Link className="text-link" href="/about">About Sirius →</Link>
      </div>
      <section className="docs-content">
        <p className="eyebrow">Operations guide</p>
        <h1>Documentation</h1>
        <p className="intro-copy">The essential workflow for running Sirius at your school, and everything you need to know about its data and activity records.</p>
        <div className="docs-list">
          <article><span>01</span><div><h2>Import records</h2><p>Open Import, upload an .xlsx or .csv file, confirm the columns, review each row, and import the rows you accept. Student account number, first name, and last name are required. See the full spreadsheet structure below.</p></div></article>
          <article><span>02</span><div><h2>Add photos</h2><p>Open a student profile and upload a JPEG, PNG, or WebP image. Photos are stored securely in Cloudinary and used on profiles and cards.</p></div></article>
          <article><span>03</span><div><h2>Print cards</h2><p>Open Cards to create stable QR codes and print card-ready layouts. A QR payload contains only the student&apos;s Sirius ID.</p></div></article>
          <article><span>04</span><div><h2>Scan and identify</h2><p>Open Scan and use the camera or a USB scanner. Sirius looks up the ID and displays the learner profile.</p></div></article>
          <article><span>05</span><div><h2>Manage access</h2><p>Administrators can open Settings to update school details, review users, see presence, disable accounts, and end user sessions.</p></div></article>
          <article><span>06</span><div><h2>Review activity</h2><p>Every sign-in, import, photo change, and settings change is written to an audit log. Administrators can review who did what, and when, from the Audit log panel in Settings.</p></div></article>
        </div>

        <div className="docs-list" id="excel-format">
          <article>
            <span>07</span>
            <div>
              <h2>Excel import file structure</h2>
              <p>Sirius imports student records from .xlsx and .csv files, up to 10 MB and 20,000 rows. Older .xls files are not accepted: open them in Excel and save them as .xlsx first. Put the column headings in the first row of the first sheet and one student per row below them.</p>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead><tr><th>Column</th><th>Required</th><th>Description</th><th>Example</th></tr></thead>
                  <tbody>
                    {excelColumns.map((column) => (
                      <tr key={column.name}><td>{column.name}</td><td>{column.required ? "Yes" : "No"}</td><td>{column.description}</td><td>{column.example}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>A row is skipped during import if <code>student_account_no</code>, <code>first_name</code>, or <code>last_name</code> is missing. Each student account number may appear only once in the file. A student who already exists is matched by this number, never duplicated, and only changes you accept are saved.</p>
              <p>For an existing student, a blank cell or a column that is not matched keeps the saved detail. To clear a detail, edit the student. A new student with a blank fee balance is recorded as owing nothing, which counts as cleared; the review screen warns about these rows. In Excel, format account and phone numbers as text so leading zeros are kept.</p>
              <p>Sirius also recognizes these column headings. Capital letters, spaces, and punctuation do not matter.</p>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead><tr><th>Standard column</th><th>Also recognized</th></tr></thead>
                  <tbody>
                    {excelAliases.map((alias) => (
                      <tr key={alias.column}><td>{alias.column}</td><td>{alias.aliases}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </article>

          <article>
            <span>08</span>
            <div>
              <h2>Audit log</h2>
              <p>Sirius keeps a record of key actions so administrators can track what happened in the system: sign-ins and failed sign-in attempts, sign-outs, account requests, password reset requests, spreadsheet imports, photo updates, school and logo settings changes, and user management actions such as creating, promoting, disabling, or logging out a user. Each entry stores who performed the action, what it affected, and when. Administrators can review the most recent activity from the Audit log panel on the Settings page.</p>
            </div>
          </article>
        </div>
      </section>
      <footer className="info-footer">Sirius by Xhenvolt · <Link href="/about">About</Link></footer>
    </main>
  );
}
