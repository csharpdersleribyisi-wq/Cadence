# Cadence — Time-Blocked Daily Planner for Google Tasks

Cadence is a time-blocked daily planner synced with **Google Tasks**. Sign in with your Google account to load your real task lists, drag tasks onto an hourly schedule in 30-minute increments, adjust block durations as your day evolves, and check tasks off with explicit confirmation so completion status stays synced with Google Tasks.

---

## Screenshots

### Daily Time-Blocked Workspace
Drag tasks from your Google Task lists onto the hourly schedule, resize blocks in 15-minute increments, follow the live current-time marker, and check off blocks as you go.

![Cadence Daily Time-Blocked Planner Workspace](src/assets/images/screenshot_planner_1797547213595.jpg)

### Google Account Connection
Sign in securely with Google to grant read/write access to your Google Tasks lists and keep your daily plan in sync.

![Cadence Sign In with Google Screen](src/assets/images/screenshot_signin_1797547213329.jpg)

### Explicit Sync Confirmation
Every change that creates, edits, completes, or deletes a task in Google Tasks displays a clear confirmation dialog before syncing.

![Cadence Confirmation Dialog for Google Tasks](src/assets/images/screenshot_confirm_1797547214535.jpg)

---

## Key Features

- **Live Google Tasks Sync**: Fetches all task lists (`All Lists` or individual lists) and tasks via the Google Tasks REST API v1 (`https://tasks.googleapis.com/tasks/v1`).
- **Drag-and-Drop Hourly Schedule**: Drag tasks from the left sidebar onto 30-minute slots between 6:00 AM and 11:00 PM, or drag existing blocks to reschedule them.
- **Click-to-Schedule & Quick Actions**: Click any open time slot to assign an unscheduled task or create a new Google Task directly at that time.
- **Flexible Block Sizing & Overlap Layout**: Resize time blocks with the bottom drag handle or `+/- 15m` controls; overlapping blocks automatically arrange into side-by-side columns.
- **Check Off As You Go**: Mark tasks complete directly from either the schedule block or the task list sidebar.
- **Explicit Mutation Confirmations**: Completing, reopening, creating, editing, or deleting any Google Task requires explicit user confirmation in a modal dialog before calling the API.
- **Day Navigation & Summary**: Step across days (`Previous`, `Today`, `Next`) with live totals for planned hours, scheduled blocks, and completed tasks.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS v4 (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Authentication**: Firebase Auth (`GoogleAuthProvider` with `https://www.googleapis.com/auth/tasks` scope and in-memory access token caching)
- **API**: Google Tasks API v1
- **Icons**: Lucide React

---

## Project Structure

```text
├── firebase-applet-config.json   # Firebase Auth & OAuth client configuration
├── index.html                    # Entry HTML & Google Fonts
├── src/
│   ├── App.tsx                   # Auth gating, task sync, schedule state, modals
│   ├── index.css                 # Tailwind CSS v4 theme & Google Sign-In styles
│   ├── components/
│   │   ├── ConfirmActionModal.tsx # Explicit confirmation dialog for Google Tasks writes
│   │   ├── HourlySchedule.tsx    # Drag-and-drop hourly timeline & block resizing
│   │   ├── SignedOutLanding.tsx  # Google Tasks connect screen
│   │   ├── TaskFormModal.tsx     # Create / edit Google Task form
│   │   └── TaskSidebar.tsx       # Task lists, search, filters, draggable task cards
│   ├── services/
│   │   ├── auth.ts               # Firebase Google Auth & in-memory token management
│   │   └── googleTasks.ts        # Google Tasks API v1 client
│   ├── types/
│   │   └── planner.ts            # TypeScript interfaces for tasks and time blocks
│   └── utils/
│       └── timeUtils.ts          # Date/time helpers, overlap layout, local schedule storage
└── vite.config.ts
```

---

## Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the development server**
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.

3. **Typecheck & build for production**
   ```bash
   npm run lint
   npm run build
   ```

---

## Security & Privacy Notes

- **In-Memory OAuth Token**: The Google OAuth access token is kept strictly in memory and cleared on sign-out or session expiration—never persisted to `localStorage` or `sessionStorage`.
- **Confirmation Before Mutations**: No Google Tasks data is created, modified, or deleted silently; every write operation requires confirming the exact change in the confirmation modal.
- **Local Schedule Persistence**: Time-block placements (`startMinutes` and `durationMinutes` per date) are stored locally in the browser per signed-in user ID.
