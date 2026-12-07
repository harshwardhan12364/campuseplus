# CampusPulse

**Selected vertical:** Campus

**Tagline:** Turn Campus Problems Into Intelligent Solutions.

CampusPulse is a responsive campus maintenance MVP that connects students, maintenance staff and administrators. It provides complaint submission, role workspaces, transparent rule-based classification, duplicate suggestions, recurring issue analysis and live operational tables.

## Hackathon problem statement

Build smarter ecosystems for the campus and industries vertical. CampusPulse is designed as an NMIET campus operations use case so students can report infrastructure issues, maintenance staff can manage assigned work, and administrators can identify priorities and recurring failures.

## Problem

Colleges often manage maintenance requests through chats, calls and registers. Complaints get missed, duplicates are repeated, urgent issues are not ranked, and maintenance history is unavailable. CampusPulse replaces fragmented communication with one accountable workflow and gives administrators data from real complaints.

## Features

- Student complaint submission with building, floor and room
- Smart category, department, priority and action recommendations
- Duplicate complaint suggestions based on text and location similarity
- Recurring issue detection across location, room and category
- Explainable Fix Risk score based on priority, pending age, recurrence and location concentration
- Administrator assignment, priority and status controls
- Maintenance staff task updates and resolution actions
- Live charts and metrics calculated from current records
- Local demo persistence in browser storage
- Responsive landing page and role portals

## Technology

- React 19 and Vite
- Tailwind CSS
- Lucide React
- Recharts
- Supabase authentication and PostgreSQL
- Browser local storage for the safe hackathon demo

Without Supabase environment variables, the app intentionally runs in demo mode using browser local storage. With valid Supabase variables, it activates authentication and database-backed production records.

## Architecture

```text
User role -> React portal -> demo adapter or Supabase adapter
                               |                    |
                               |                    +-> Supabase Auth
                               |                    +-> PostgreSQL complaints
                               |                    +-> assignments and activity logs
                               +-> reusable intelligence engine
                                    -> classification
                                    -> duplicate detection
                                    -> recurring issue analysis
```

The `src/intelligence.js` module owns classification and detection rules. `src/data.js` contains clearly identified sample records. `src/App.jsx` provides the landing page and role experiences.

## Run locally

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Build and lint

```powershell
npm run build
npm run lint
```

## Demo instructions

1. Open **Explore demo** or **Open student portal**.
2. Submit a complaint containing phrases such as `water leaking`, `sparking socket`, or `projector not working`.
3. Switch to **Admin** to review live metric changes and edit assignment, priority and status.
4. Switch to **Staff** to mark tasks in progress or resolved.
5. Browser storage persists demo changes until storage is cleared.

Reset demo data by removing `campuspulse-complaints` from browser local storage and refreshing.

## Intelligence rules

- Safety keywords produce Critical priority.
- Electrical and water leakage keywords produce High priority.
- Equipment issues produce Medium priority.
- General repairs produce Low priority.
- Duplicate suggestions compare text overlap and matching building/room without discarding reports.
- Recurring issues require at least two matching building, room and category reports.
- Fix Risk is a 0–100 transparent score; the UI shows the active reasons behind the score without using black-box AI.

## Environment variables

Copy `.env.example` to `.env.local` and replace placeholders with values from your Supabase project:

```powershell
Copy-Item .env.example .env.local
```

- `VITE_SUPABASE_URL`: Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: public anonymous key only
- `VITE_SUPABASE_INSTITUTION_ID`: NMIET institution UUID used for registration

Never add the Supabase service-role key to frontend code or environment variables exposed to Vite.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/migrations/202612080001_campuspulse.sql` in the Supabase SQL editor.
3. Configure email/password authentication in Supabase.
4. Set the Vite environment variables in local development and Vercel.
5. Create at least one administrator profile by assigning the account's `role` to `admin` in `public.profiles`.

The migration creates `institutions`, `profiles`, `departments`, `buildings`, `complaints`, `assignments`, `activity_logs`, and `duplicate_groups`. It also adds timestamps, indexes, authentication profile creation, and institution/role Row Level Security policies.

## Security and limitations

- No API keys or Supabase service-role credentials are stored in the frontend.
- Only the public Supabase anon key belongs in Vite environment variables.
- Supabase migration must be applied before production authentication can load records.
- The demo does not authenticate users or enforce production access controls.
- Browser local storage is not suitable for multi-user or permanent records.
- Authentication, Supabase RLS, uploaded media storage and notification delivery require configuration.
- Landing preview statistics are labeled sample content and are separate from live portal analytics.

## Deployment

The Vite application can be deployed to Vercel. Supabase can replace the browser store in production.

Live deployment URL: Not yet configured and not claimed.

GitHub repository URL: https://github.com/harshwardhan12364/campuseplus

## Test coverage

Manual critical checks include valid and invalid complaint submission, rule-based classification, duplicate detection, recurring issue detection, admin assignments, staff status updates and browser persistence.

## Two-minute demo script

1. Open the landing page and explain the fragmented WhatsApp, call and register problem.
2. Enter the student portal and submit: “Water is leaking continuously near the second-floor washroom.”
3. Show the recommended Plumbing department, High priority and duplicate detection feedback.
4. Switch to Admin and demonstrate the live metric and complaint table changes.
5. Override a priority or assignment and switch to Staff to mark the task in progress or resolved.
6. Return to Admin and show the recurring issue insight and department workload view.

## Judge pitch

CampusPulse turns scattered campus maintenance reports into one accountable, intelligent workflow. It helps students report issues quickly, gives maintenance teams a clear task queue and gives administrators the priority, duplicate and recurrence context needed to prevent repeated failures. The MVP is local-first and transparent, with a migration-ready structure for Supabase and multi-institution access.
