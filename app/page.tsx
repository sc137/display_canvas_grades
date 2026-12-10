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
  pointsEarned: number | null;
  gradePercent: number | null;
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
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error("This CSV contains an unfinished quoted field.");
  row.push(field);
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

function parseNumber(text = "") {
  const trimmed = text.trim();
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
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
    const pointsPossible = parseNumber(pointsRow[index]);
    if (pointsPossible === null) return [];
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
  const className = parseClassName(fileName) || course.courseNumber || "Canvas gradebook";
  const students = studentRows.map((row, rowIndex) => ({
    id: row[idIndex]?.trim() || `${row[studentIndex].trim()}-${rowIndex}`,
    name: row[studentIndex].trim(),
    pointsEarned: parseNumber(row[currentPointsIndex]),
    gradePercent: parseNumber(row[currentScoreIndex]?.trim().replace(/%$/, "")),
    letterGrade: row[currentGradeIndex]?.trim() ?? "",
    assignments: assignmentColumns.map((assignment) => {
      const rawScore = row[assignment.index]?.trim() ?? "";
      return {
        name: assignment.name,
        pointsPossible: assignment.pointsPossible,
        pointsEarned: parseNumber(rawScore),
        rawScore,
      };
    }),
  }));

  return { ...course, className, totalPossiblePoints, students, fileName };
}

function escapeCsv(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function formatScore(value: number | null, suffix = "") {
  return value === null ? "—" : `${value.toFixed(2)}${suffix}`;
}

function pointsMissed(assignment: AssignmentResult) {
  return assignment.pointsEarned === null
    ? null
    : Math.max(assignment.pointsPossible - assignment.pointsEarned, 0);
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
  const reportHeadingRef = useRef<HTMLHeadingElement>(null);
  const studentHeadingRef = useRef<HTMLHeadingElement>(null);
  const latestImport = useRef(0);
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
          return (pointsMissed(assignment) ?? 0) > 0;
        }
        if (assignmentFilter === "zeros") {
          return !assignment.rawScore || assignment.pointsEarned === 0;
        }
        return true;
      })
    : [];

  useEffect(() => {
    if (report) reportHeadingRef.current?.focus();
  }, [report]);

  useEffect(() => {
    if (!selectedStudent) return;
    studentHeadingRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeStudent();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [selectedStudent]);

  async function loadFile(file?: File) {
    if (!file) return;
    const importId = ++latestImport.current;
    setError("");

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setReport(null);
      setError("Choose a CSV file to continue.");
      return;
    }

    try {
      const contents = await file.text();
      if (importId !== latestImport.current) return;
      setReport(buildReport(contents, file.name));
      setStudentFilter("");
      setSelectedStudent(null);
      setAssignmentFilter("all");
    } catch (caught) {
      if (importId !== latestImport.current) return;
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
      student.pointsEarned?.toFixed(2) ?? "",
      student.gradePercent?.toFixed(2) ?? "",
      student.letterGrade,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = `${report.className.replaceAll(" ", "-")}-grade-summary.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main>
      <div className="page-shell">
        <input ref={inputRef} type="file" accept=".csv,text/csv" onChange={handleFileChange} hidden />
        {!report ? (
          <section className="upload-view" aria-labelledby="upload-title">
            <div className="intro-copy">
              <h1 id="upload-title">Turn a Canvas grade export into a clear class summary.</h1>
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
              <h2>Drag your grade export here</h2>
              <p>or choose it from your computer</p>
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
              <h1 id="student-focus-title" ref={studentHeadingRef} tabIndex={-1}>{selectedStudent.name}</h1>
              <span>{report.className}</span>
            </div>

            <div className="focus-summary">
              <article>
                <span>Current points</span>
                <strong>{formatScore(selectedStudent.pointsEarned)}</strong>
              </article>
              <article>
                <span>Points possible</span>
                <strong>{report.totalPossiblePoints.toFixed(2)}</strong>
              </article>
              <article>
                <span>Points missed on graded work</span>
                <strong>{selectedStudent.assignments.reduce(
                  (total, assignment) => total + (pointsMissed(assignment) ?? 0),
                  0,
                ).toFixed(2)}</strong>
              </article>
              <article>
                <span>Current grade</span>
                <strong>{formatScore(selectedStudent.gradePercent, "%")}</strong>
                <span className={`grade-badge${gradeColorClass(selectedStudent.letterGrade)}`}>
                  {selectedStudent.letterGrade || "—"}
                </span>
              </article>
            </div>

            <div className="assignment-card">
              <div className="assignment-heading">
                <div>
                  <h2 id="assignment-title">Assignment details</h2>
                  <p role="status">{focusedAssignments.length} of {selectedStudent.assignments.length} assignments</p>
                </div>
                <div className="assignment-filters" role="group" aria-label="Filter assignments">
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
              <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="assignment-title">
                <table className="assignment-table">
                  <caption className="visually-hidden">Assignment details</caption>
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
                      const missed = pointsMissed(assignment);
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
          <section className="report-view">
            <div className="report-heading">
              <div>
                <p className="file-name">{report.fileName}</p>
                <h1 ref={reportHeadingRef} tabIndex={-1}>{report.className}</h1>
                <button className="text-button" type="button" onClick={() => inputRef.current?.click()}>
                  Choose a different file
                </button>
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
                  <h2 id="student-grades-title">Current student grades</h2>
                  <p role="status">{filteredStudents.length} of {report.students.length} students</p>
                </div>
                <div className="table-actions">
                  <label className="visually-hidden" htmlFor="student-filter">Filter students</label>
                  <input
                    ref={studentFilterRef}
                    className="student-filter-input"
                    id="student-filter"
                    type="search"
                    value={studentFilter}
                    placeholder="Filter students"
                    onChange={(event) => setStudentFilter(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.nativeEvent.isComposing &&
                        event.nativeEvent.keyCode !== 229 &&
                        filteredStudents[0]
                      ) {
                        event.preventDefault();
                        openStudent(filteredStudents[0]);
                      }
                    }}
                  />
                  <button className="table-export" type="button" onClick={exportReport}>
                    Export CSV
                  </button>
                </div>
              </div>
              <p className="table-note">Check final, unposted, and override grades in Canvas before posting.</p>
              <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="student-grades-title">
                <table>
                  <caption className="visually-hidden">Current student grades from Canvas</caption>
                  <thead>
                    <tr>
                      <th scope="col">Student name</th>
                      <th scope="col">Current points</th>
                      <th scope="col">Current score</th>
                      <th scope="col">Current grade</th>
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
                        <td>{formatScore(student.pointsEarned)}</td>
                        <td>{formatScore(student.gradePercent, "%")}</td>
                        <td>
                          <span className={`grade-badge${gradeColorClass(student.letterGrade)}`}>
                            {student.letterGrade || "—"}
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
                  <h2 id="distribution-title">Grade distribution</h2>
                  <p>Share of all students in each A–F grade band</p>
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
