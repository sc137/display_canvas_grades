"use client";

import { ChangeEvent, DragEvent, useRef, useState } from "react";

type StudentGrade = {
  name: string;
  pointsEarned: number;
  gradePercent: number;
  letterGrade: string;
};

type GradeReport = {
  className: string;
  crn: string;
  totalPossiblePoints: number;
  students: StudentGrade[];
  fileName: string;
};

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  row.push(field.replace(/\r$/, ""));
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function parseSection(section: string) {
  const cleaned = section.trim();
  const withoutTerm = cleaned.split(".")[0];
  const parts = withoutTerm.split("-");

  if (parts.length >= 4 && /^\d{4,6}$/.test(parts.at(-1) ?? "")) {
    return {
      className: `${parts[0]} ${parts.slice(1, -1).join("-")}`,
      crn: parts.at(-1) ?? "—",
    };
  }

  return { className: withoutTerm.replaceAll("-", " "), crn: "—" };
}

function numberAt(row: string[], index: number) {
  const value = Number.parseFloat(row[index] ?? "");
  return Number.isFinite(value) ? value : 0;
}

function buildReport(text: string, fileName: string): GradeReport {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 3) {
    throw new Error("This CSV does not include a header, points row, and student records.");
  }

  const headers = rows[0].map((header) => header.trim());
  const studentIndex = headers.indexOf("Student");
  const sectionIndex = headers.indexOf("Section");
  const currentPointsIndex = headers.indexOf("Current Points");
  const currentScoreIndex = headers.indexOf("Current Score");
  const currentGradeIndex = headers.indexOf("Current Grade");

  const required = [
    studentIndex,
    sectionIndex,
    currentPointsIndex,
    currentScoreIndex,
    currentGradeIndex,
  ];
  if (required.some((index) => index < 0)) {
    throw new Error("This does not appear to be the expected Canvas grade export.");
  }

  const pointsRowIndex = rows.findIndex(
    (row, index) => index > 0 && row[studentIndex]?.trim() === "Points Possible",
  );
  if (pointsRowIndex < 0) {
    throw new Error('The CSV is missing its "Points Possible" row.');
  }

  const pointsRow = rows[pointsRowIndex];
  const firstAssignmentIndex = sectionIndex + 1;
  const totalPossiblePoints = pointsRow
    .slice(firstAssignmentIndex, currentPointsIndex)
    .reduce((total, value) => {
      const points = Number.parseFloat(value);
      return Number.isFinite(points) ? total + points : total;
    }, 0);

  const studentRows = rows.slice(pointsRowIndex + 1).filter((row) => {
    const name = row[studentIndex]?.trim();
    return name && name !== "Student, Test";
  });
  if (!studentRows.length) throw new Error("No student records were found in this CSV.");

  const section = studentRows[0][sectionIndex] ?? "";
  const course = parseSection(section);
  const students = studentRows.map((row) => ({
    name: row[studentIndex].trim(),
    pointsEarned: numberAt(row, currentPointsIndex),
    gradePercent: numberAt(row, currentScoreIndex),
    letterGrade: row[currentGradeIndex]?.trim() || "—",
  }));

  return { ...course, totalPossiblePoints, students, fileName };
}

function escapeCsv(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<GradeReport | null>(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  async function loadFile(file?: File) {
    if (!file) return;
    setError("");

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setReport(null);
      setError("Choose a CSV file to continue.");
      return;
    }

    try {
      setReport(buildReport(await file.text(), file.name));
    } catch (caught) {
      setReport(null);
      setError(caught instanceof Error ? caught.message : "The CSV could not be read.");
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void loadFile(event.dataTransfer.files[0]);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    void loadFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function exportReport() {
    if (!report) return;
    const header = [
      "Class",
      "CRN",
      "Total Possible Points",
      "Student Name",
      "Points Earned",
      "Grade Percent",
      "Letter Grade",
    ];
    const rows = report.students.map((student) => [
      report.className,
      report.crn,
      report.totalPossiblePoints.toFixed(2),
      student.name,
      student.pointsEarned.toFixed(2),
      student.gradePercent.toFixed(2),
      student.letterGrade,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${report.className.replaceAll(" ", "-")}-grade-summary.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <main>
      <div className="page-shell">
        <header className="app-header">
          <div className="brand-mark" aria-hidden="true">G</div>
          <div>
            <p className="eyebrow">Canvas grade summary</p>
            <h1>Grade Display</h1>
          </div>
          {report && (
            <button className="export-button" type="button" onClick={exportReport}>
              Export CSV
            </button>
          )}
        </header>

        {!report ? (
          <section className="upload-view" aria-labelledby="upload-title">
            <div className="intro-copy">
              <p className="eyebrow">Fast, private, and focused</p>
              <h2 id="upload-title">Turn a Canvas grade export into a clear class summary.</h2>
              <p>
                Drop in the standard CSV export. The file is processed only in this browser
                and is never uploaded.
              </p>
            </div>

            <div
              className={`drop-zone${isDragging ? " is-dragging" : ""}`}
              onDragEnter={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <div className="upload-icon" aria-hidden="true">CSV</div>
              <h3>Drag your grade export here</h3>
              <p>or choose it from your computer</p>
              <input
                ref={inputRef}
                className="visually-hidden"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                aria-label="Choose a Canvas grade CSV"
              />
              <button className="primary-button" type="button" onClick={() => inputRef.current?.click()}>
                Choose CSV file
              </button>
              <span>Standard Canvas gradebook CSV</span>
            </div>

            {error && <p className="error-message" role="alert">{error}</p>}
          </section>
        ) : (
          <section className="report-view" aria-live="polite">
            <div className="report-heading">
              <div>
                <p className="file-name">{report.fileName}</p>
                <h2>{report.className}</h2>
                <button className="text-button" type="button" onClick={() => inputRef.current?.click()}>
                  Choose a different file
                </button>
                <input
                  ref={inputRef}
                  className="visually-hidden"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  aria-label="Choose a different Canvas grade CSV"
                />
              </div>
              <div className="summary-cards">
                <article>
                  <span>Class</span>
                  <strong>{report.className}</strong>
                </article>
                <article>
                  <span>CRN</span>
                  <strong>{report.crn}</strong>
                </article>
                <article>
                  <span>Total possible points</span>
                  <strong>{report.totalPossiblePoints.toFixed(2)}</strong>
                </article>
              </div>
            </div>

            <div className="table-card">
              <div className="table-title-row">
                <div>
                  <h3>Student grades</h3>
                  <p>{report.students.length} students</p>
                </div>
                <button className="mobile-export" type="button" onClick={exportReport}>
                  Export CSV
                </button>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Student name</th>
                      <th scope="col">Points earned</th>
                      <th scope="col">Grade percent</th>
                      <th scope="col">Letter grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.students.map((student) => (
                      <tr key={`${student.name}-${student.pointsEarned}`}>
                        <th scope="row">{student.name}</th>
                        <td>{student.pointsEarned.toFixed(2)}</td>
                        <td>{student.gradePercent.toFixed(2)}%</td>
                        <td><span className="grade-badge">{student.letterGrade}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
