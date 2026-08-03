"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";

type AssignmentResult = {
  name: string;
  pointsPossible: number;
  pointsEarned: number | null;
  rawScore: string;
};

type StudentGrade = {
  id: string;
  name: string;
  pointsEarned: number;
  gradePercent: number;
  letterGrade: string;
  assignments: AssignmentResult[];
};

type GradeReport = {
  className: string;
  courseNumber: string;
  crn: string;
  totalPossiblePoints: number;
  students: StudentGrade[];
  fileName: string;
};

const gradeBands = ["A", "B", "C", "D", "F"] as const;
type AssignmentFilter = "all" | "missed" | "zeros";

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
      courseNumber: parts.slice(0, 2).join("-"),
      crn: parts.at(-1) ?? "—",
    };
  }

  return {
    courseNumber: parts.length >= 2 ? parts.slice(0, 2).join("-") : withoutTerm,
    crn: "—",
  };
}

function parseClassName(fileName: string) {
  const withoutExtension = fileName.replace(/\.csv$/i, "");
  const namePortion = withoutExtension.match(/(?:^|_)Grades-(.+)$/i)?.[1];
  return namePortion?.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() ?? "";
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
  const idIndex = headers.indexOf("ID");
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
  const assignmentColumns = headers.flatMap((name, index) => {
    if (index < firstAssignmentIndex || index >= currentPointsIndex) return [];
    const pointsPossible = Number.parseFloat(pointsRow[index] ?? "");
    if (!Number.isFinite(pointsPossible)) return [];
    return [{
      index,
      name: name.replace(/\s+\(\d+\)\s*$/, "").trim(),
      pointsPossible,
    }];
  });
  const totalPossiblePoints = assignmentColumns.reduce(
    (total, assignment) => total + assignment.pointsPossible,
    0,
  );

  const studentRows = rows.slice(pointsRowIndex + 1).filter((row) => {
    const name = row[studentIndex]?.trim();
    return name && name !== "Student, Test";
  });
  if (!studentRows.length) throw new Error("No student records were found in this CSV.");

  const section = studentRows[0][sectionIndex] ?? "";
  const course = parseSection(section);
  const className = parseClassName(fileName) || course.courseNumber;
  const students = studentRows.map((row, rowIndex) => ({
    id: row[idIndex]?.trim() || `${row[studentIndex].trim()}-${rowIndex}`,
    name: row[studentIndex].trim(),
    pointsEarned: numberAt(row, currentPointsIndex),
    gradePercent: numberAt(row, currentScoreIndex),
    letterGrade: row[currentGradeIndex]?.trim() || "—",
    assignments: assignmentColumns.map((assignment) => {
      const rawScore = row[assignment.index]?.trim() ?? "";
      const pointsEarned = Number.parseFloat(rawScore);
      return {
        name: assignment.name,
        pointsPossible: assignment.pointsPossible,
        pointsEarned: Number.isFinite(pointsEarned) ? pointsEarned : null,
        rawScore,
      };
    }),
  }));

  return { ...course, className, totalPossiblePoints, students, fileName };
}

function escapeCsv(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function gradeBand(letterGrade: string) {
  const grade = letterGrade.trim().charAt(0).toUpperCase();
  return gradeBands.find((band) => band === grade) ?? null;
}

function gradeColorClass(letterGrade: string) {
  const grade = gradeBand(letterGrade);
  return grade ? ` grade-${grade.toLowerCase()}` : "";
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const studentFilterRef = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<GradeReport | null>(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [studentFilter, setStudentFilter] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<StudentGrade | null>(null);
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>("all");
  const gradeDistribution = report
    ? gradeBands.map((grade) => {
        const count = report.students.filter(
          (student) => gradeBand(student.letterGrade) === grade,
        ).length;
        return {
          grade,
          count,
          percentage: Math.round((count / report.students.length) * 100),
        };
      })
    : [];
  const filteredStudents = report
    ? report.students.filter((student) =>
        student.name.toLocaleLowerCase().includes(studentFilter.trim().toLocaleLowerCase()),
      )
    : [];
  const focusedAssignments = selectedStudent
    ? selectedStudent.assignments.filter((assignment) => {
        if (assignmentFilter === "missed") {
          return assignment.pointsEarned !== null
            && assignment.pointsEarned < assignment.pointsPossible;
        }
        if (assignmentFilter === "zeros") {
          return assignment.pointsEarned === null || assignment.pointsEarned === 0;
        }
        return true;
      })
    : [];

  useEffect(() => {
    if (!selectedStudent) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeStudent();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [selectedStudent]);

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
      setStudentFilter("");
      setSelectedStudent(null);
      setAssignmentFilter("all");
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

  function openStudent(student: StudentGrade) {
    setSelectedStudent(student);
    setAssignmentFilter("all");
    window.scrollTo({ top: 0 });
  }

  function closeStudent() {
    setSelectedStudent(null);
    setAssignmentFilter("all");
    window.requestAnimationFrame(() => studentFilterRef.current?.focus());
  }

  function exportReport() {
    if (!report) return;
    const header = [
      "Class",
      "Course Number",
      "CRN",
      "Total Possible Points",
      "Student Name",
      "Points Earned",
      "Grade Percent",
      "Letter Grade",
    ];
    const rows = report.students.map((student) => [
      report.className,
      report.courseNumber,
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
        {!report ? (
          <section className="upload-view" aria-labelledby="upload-title">
            <div className="intro-copy">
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
        ) : selectedStudent ? (
          <section className="student-focus" aria-labelledby="student-focus-title">
            <div className="focus-navigation">
              <button className="back-button" type="button" onClick={closeStudent}>
                <span aria-hidden="true">←</span> Back to class
              </button>
              <span>Press Esc to return</span>
            </div>

            <div className="focus-heading">
              <p>{report.courseNumber} · CRN {report.crn}</p>
              <h2 id="student-focus-title">{selectedStudent.name}</h2>
              <span>{report.className}</span>
            </div>

            <div className="focus-summary">
              <article>
                <span>Points earned</span>
                <strong>{selectedStudent.pointsEarned.toFixed(2)}</strong>
              </article>
              <article>
                <span>Points possible</span>
                <strong>{report.totalPossiblePoints.toFixed(2)}</strong>
              </article>
              <article>
                <span>Points missed</span>
                <strong>{Math.max(
                  report.totalPossiblePoints - selectedStudent.pointsEarned,
                  0,
                ).toFixed(2)}</strong>
              </article>
              <article>
                <span>Current grade</span>
                <strong>{selectedStudent.gradePercent.toFixed(2)}%</strong>
                <span className={`grade-badge${gradeColorClass(selectedStudent.letterGrade)}`}>
                  {selectedStudent.letterGrade}
                </span>
              </article>
            </div>

            <div className="assignment-card">
              <div className="assignment-heading">
                <div>
                  <h3>Assignment details</h3>
                  <p>{focusedAssignments.length} of {selectedStudent.assignments.length} assignments</p>
                </div>
                <div className="assignment-filters" aria-label="Filter assignments">
                  {([
                    ["all", "All assignments"],
                    ["missed", "Points missed"],
                    ["zeros", "Zeros / ungraded"],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={assignmentFilter === value ? "is-active" : ""}
                      aria-pressed={assignmentFilter === value}
                      onClick={() => setAssignmentFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="table-scroll">
                <table className="assignment-table">
                  <thead>
                    <tr>
                      <th scope="col">Assignment</th>
                      <th scope="col">Earned</th>
                      <th scope="col">Possible</th>
                      <th scope="col">Missed</th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {focusedAssignments.map((assignment, index) => {
                      const missed = assignment.pointsEarned === null
                        ? null
                        : Math.max(assignment.pointsPossible - assignment.pointsEarned, 0);
                      const result = assignment.pointsEarned === null
                        ? assignment.rawScore || "Ungraded"
                        : assignment.pointsPossible > 0
                          ? `${Math.round((assignment.pointsEarned / assignment.pointsPossible) * 100)}%`
                          : "0-point";
                      return (
                        <tr key={`${assignment.name}-${index}`}>
                          <th scope="row">{assignment.name}</th>
                          <td>{assignment.pointsEarned === null
                            ? assignment.rawScore || "—"
                            : assignment.pointsEarned.toFixed(2)}</td>
                          <td>{assignment.pointsPossible.toFixed(2)}</td>
                          <td>{missed === null ? "—" : missed.toFixed(2)}</td>
                          <td>{result}</td>
                        </tr>
                      );
                    })}
                    {!focusedAssignments.length && (
                      <tr>
                        <td className="empty-table" colSpan={5}>No assignments match this filter.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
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
                  <span>Course number</span>
                  <strong>{report.courseNumber}</strong>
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
                  <p>{filteredStudents.length} of {report.students.length} students</p>
                </div>
                <div className="table-actions">
                  <input
                    ref={studentFilterRef}
                    className="student-filter-input"
                    type="search"
                    value={studentFilter}
                    placeholder="Filter students"
                    aria-label="Filter students"
                    onChange={(event) => setStudentFilter(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && filteredStudents[0]) {
                        openStudent(filteredStudents[0]);
                      }
                    }}
                  />
                  <button className="table-export" type="button" onClick={exportReport}>
                    Export CSV
                  </button>
                </div>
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
                    {filteredStudents.map((student) => (
                      <tr key={student.id}>
                        <th scope="row">
                          <button
                            className="student-link"
                            type="button"
                            onClick={() => openStudent(student)}
                          >
                            {student.name}
                          </button>
                        </th>
                        <td>{student.pointsEarned.toFixed(2)}</td>
                        <td>{student.gradePercent.toFixed(2)}%</td>
                        <td>
                          <span className={`grade-badge${gradeColorClass(student.letterGrade)}`}>
                            {student.letterGrade}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {!filteredStudents.length && (
                      <tr>
                        <td className="empty-table" colSpan={4}>No students match this filter.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <section className="distribution-card" aria-labelledby="distribution-title">
              <div className="distribution-heading">
                <div>
                  <h3 id="distribution-title">Grade distribution</h3>
                  <p>Students grouped by current letter grade</p>
                </div>
                <span>{report.students.length} total</span>
              </div>
              <div className="distribution-list">
                {gradeDistribution.map(({ grade, count, percentage }) => (
                  <div className="distribution-row" key={grade}>
                    <span className={`distribution-grade grade-${grade.toLowerCase()}`}>
                      {grade}
                    </span>
                    <div className="distribution-track" aria-hidden="true">
                      <span
                        className={`distribution-fill distribution-fill-${grade.toLowerCase()}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <strong>{count}</strong>
                    <span className="distribution-percent">{percentage}%</span>
                  </div>
                ))}
              </div>
            </section>
          </section>
        )}
      </div>
    </main>
  );
}
