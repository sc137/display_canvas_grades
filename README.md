# Grade Display

## Live application

### [Open Grade Display](https://sc137.github.io/display_canvas_grades/)

> **Live page URL:** `https://sc137.github.io/display_canvas_grades/`

Grade Display turns a Canvas gradebook CSV export into a readable course summary. It is a static, single-purpose web app: all CSV processing stays in the browser, and the file is never uploaded to a server.

## Features

- drag-and-drop or file-picker CSV import
- course name from the export filename
- course number, CRN, and total possible points
- sortable-looking, alternating student rows with color-coded letter grades
- student filtering and keyboard selection
- a focused assignment-by-assignment student view
- grade distribution chart
- CSV export of the class summary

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

## Publish with GitHub Pages

The included `.github/workflows/deploy-pages.yml` workflow builds and deploys the site whenever `main` is pushed. The application will be published at `https://sc137.github.io/display_canvas_grades/`.

1. Create a GitHub repository and push this project to its `main` branch.
2. In the repository, open **Settings > Pages**.
3. Under **Build and deployment**, choose **GitHub Actions** as the source.
4. Open the repository's **Actions** tab to follow the deployment.

No server, database, or ChatGPT hosting is required.

### First push

```bash
git init
git add .
git commit -m "Initial Grade Display release"
git branch -M main
git remote add origin https://github.com/sc137/display_canvas_grades.git
git push -u origin main
```

Before committing, run `git status` and confirm that no student-data files are listed.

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
