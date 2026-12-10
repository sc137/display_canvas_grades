# Display Canvas Gradebook

[Open Grade Display](https://sc137.github.io/display_canvas_grades/)

Grade Display turns a Canvas Gradebook CSV export into a class summary. The browser processes the file locally.

## Features

- drag-and-drop or file-picker CSV import
- course name from the export filename
- course number, CRN, and total possible points
- a class table with color-coded letter grades
- student filtering and keyboard selection
- a focused assignment-by-assignment student view
- grade distribution chart
- CSV export of the class summary

## Screenshots

Both views use a fictional class and sample grades.

### Class summary

![Class summary with current grades for seven sample students and an A–F distribution chart](docs/screenshots/class-summary.png)

### Student detail

![Student detail with current grade, earned points, and four assignment results](docs/screenshots/student-detail.png)

## Checking grades

The class table and summary CSV use the Canvas **Current Points**, **Current Score**, and **Current Grade** columns. Blank scores appear as a dash on screen and remain blank in the summary CSV. An explicit zero stays zero.

Before posting final grades, verify the **Final**, **Unposted**, and **Override** values in Canvas. The summary CSV is for review. [Canvas Gradebook export guide](https://community.instructure.com/en/instructure/kb/articles/660866-come-posso-esportare-i-voti-nel-registro-delle-valutazioni)

## Data privacy

Canvas grade exports may contain protected student information. Do not commit real grade files to this repository. The included `.gitignore` blocks CSV and common spreadsheet files by default.

The deployed application has no server-side storage, analytics, database, or file-upload endpoint.

## Local development

Node.js 22.13 or newer is required.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>.

## Test the static site locally

```bash
npm run build
npm run start
```

The production site is generated in `out/`, and `npm run start` serves that folder at <http://localhost:3000>.

## Deployment

The GitHub Pages workflow checks and deploys the static site when `main` is pushed. Deployment status is available in the repository’s **Actions** tab.

## Commands

- `npm run dev`: start the Next.js development server
- `npm run build`: generate the static site in `out/`
- `npm run start`: serve the generated static site locally
- `npm test`: build and verify the static site and current grade-report features
- `npm run lint`: check the source for lint errors

## Project structure

- `app/`: application interface, CSV parsing, report display, and styles
- `.github/workflows/deploy-pages.yml`: GitHub Pages build and deployment
- `tests/`: static-export and feature checks
- `out/`: generated production site; excluded from Git because GitHub Actions builds it
