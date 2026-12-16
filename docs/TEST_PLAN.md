# Manual test plan

Run these against a fresh database with `seed_categories` and `seed_demo` loaded (see SETUP.md). Demo password: `DemoPass#2026`. Fill in the **Actual result** and **Pass/Fail** columns yourself while testing; they are deliberately blank.

Test on a phone-width window (390px) and a desktop window (1280px or wider).

## A. Authentication and access control

| ID | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|
| A1 | Register as a jobseeker with a new email | Account created, taken to onboarding | | |
| A2 | Register with an email that already exists | Error on the email field | | |
| A3 | Register with password `12345678` | Error explaining the password is too weak | | |
| A4 | Log in with a wrong password | Generic "email or password is incorrect" message | | |
| A5 | Log in, refresh the browser page | Still signed in | | |
| A6 | Log out, press Back | Protected pages redirect to login | | |
| A7 | Request a password reset; copy the link from the Django terminal; set a new password | Can log in with the new password | | |
| A8 | As seeker1, open `/recruiter` in the address bar | Redirected to the seeker home | | |
| A9 | As seeker1, open `/applications/<id of seeker2's application>` | "Not found", no data shown | | |
| A10 | As recruiter1, call `GET /api/v1/recruiter/applications/<id of an applicant to recruiter2>/` with your token | 404 | | |
| A11 | As admin, suspend seeker3, then try to log in as seeker3 | Login refused | | |

## B. Jobseeker

| ID | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|
| B1 | Complete onboarding (headline, skills, CV upload) | Lands on home; profile completeness rises | | |
| B2 | Upload a `.txt` file renamed to `.pdf` | Rejected as not a real PDF | | |
| B3 | Upload a PDF over 5 MB | Rejected with size message | | |
| B4 | Search "developer", filter province Bagmati, sort by salary | Results match filters; URL keeps the filters | | |
| B5 | Combine filters that match nothing | Empty state with a way to clear filters | | |
| B6 | Save a job, open Saved jobs | Job listed; unsave removes it | | |
| B7 | Apply to a job with a CV and cover letter | Success message; application appears as Submitted | | |
| B8 | Try to apply to the same job again | Refused: already applied | | |
| B9 | Open the application detail | Stage rail and timeline with timestamps | | |
| B10 | Send a message to the recruiter | Message appears; recruiter sees unread badge | | |
| B11 | Withdraw an open application | Status Withdrawn; cannot withdraw again | | |
| B12 | Try to delete a CV that is attached to an open application | Refused with explanation | | |

## C. Recruiter

| ID | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|
| C1 | Register as recruiter, fill company form | Company status Pending; publishing blocked with a notice | | |
| C2 | As recruiter1, create a job, leave responsibilities empty, publish | Publish refused with list of missing fields | | |
| C3 | Fill required fields, set closing date in the past | Validation error on closing date | | |
| C4 | Publish a complete job | Appears in public search | | |
| C5 | Open the job pipeline | Applicants grouped by stage (board on desktop, list on phone) | | |
| C6 | Move an applicant Submitted → Interview | Not offered as an option (not an allowed move) | | |
| C7 | Move Submitted → Under review with a note | Applicant sees the new status and note; gets a notification | | |
| C8 | Add a private note when moving | Applicant does not see the private note | | |
| C9 | Select two applicants, bulk move to Rejected | Both moved; summary shows counts | | |
| C10 | Download an applicant's CV | File downloads | | |
| C11 | Close a job | Disappears from search; apply button gone | | |
| C12 | Duplicate a job | New draft with the same content | | |

## D. Administrator

| ID | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|
| D1 | Open Employers → Pending, verify recruiter4's company | Status Verified; recruiter4 can now publish | | |
| D2 | Reject a company with a note | Recruiter sees rejection and note | | |
| D3 | As a seeker, report a job; as admin, resolve the report | Report moves to resolved with note | | |
| D4 | Hide a job | Job disappears from public search | | |
| D5 | Open Audit log | Actions above are listed with actor and time | | |
| D6 | As a recruiter, open `/admin` | Redirected away; API returns 403 | | |

## E. Layout and accessibility

| ID | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|
| E1 | At 390px width, visit every page in the bottom nav | No horizontal scrolling; nav visible | | |
| E2 | At 1280px width | Sidebar replaces bottom nav | | |
| E3 | Use only the keyboard to apply for a job | Focus is visible; modal traps focus; Escape closes it | | |
| E4 | Open a page with slow network (DevTools → Slow 3G) | Skeletons shown while loading | | |

## F. Round 2 features

| ID | Steps | Expected result | Actual result | Pass/Fail |
|---|---|---|---|---|
| F1 | Sign in as seeker1 in one browser and recruiter1 in another. Recruiter moves seeker1's application to Shortlisted | Within about 2 s the seeker sees a toast and the bell badge increases, without refreshing | | |
| F2 | Open that application as the seeker | "Where you stand" shows stage counts and "You are one of N…"; no other names are visible | | |
| F3 | As seeker1, open Find jobs and sort by Best match | Cards show a match badge; the job page explains matched and missing skills | | |
| F4 | As recruiter1, publish a job needing skills seeker1 has | seeker1 receives a "new job matches your profile" notification | | |
| F5 | Switch the language to नेपाली from the sidebar, then reload | All menus, buttons and labels are in Nepali and the choice is kept | | |
| F6 | As recruiter1, open Analytics; change the period; export applications CSV | Figures change with the period; the CSV opens in Excel | | |
| F7 | As recruiter1, open Pipeline | Candidates from all jobs appear; filter by job works; Best match only reorders | | |
| F8 | As recruiter1, schedule a video interview starting now for a shortlisted candidate | Candidate is notified; application moves to Interview | | |
| F9 | Both open the interview and press Join call, allowing camera and microphone | Both see and hear each other; timer runs; mute and camera buttons work; leaving returns the other to "Waiting" | | |
| F10 | As another seeker, open `/interviews/<that id>` | "Could not be found" (API returns 404) | | |
| F11 | As a seeker, open CV builder, add a project, download the PDF, then "Use as my CV" | PDF downloads; the CV appears in Profile and in the apply dialog | | |
| F12 | As admin, apply for a job with a seeker account first, then open Admin → Overview and Applications | The new application is listed and the admin has a notification | | |
