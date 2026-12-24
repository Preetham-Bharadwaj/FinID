# FinID: Google Stitch prompts

## How to use this

1. Start a new project in Stitch and import `DESIGN.md` (same folder). It holds the colors, fonts and rules, so the prompts below only describe content. If you can't import it, paste its text as your first message.
2. Paste **one prompt at a time**, in order. Wait for the screen, fix it, then move on.
3. Worker screens: generate for **mobile** first. Landing and lender screens: generate for **desktop** first.
4. When a screen looks right, paste the matching message from "Make the other size" at the end.
5. To fix something, ask for one or two changes per message, for example: "Make the FinID number larger and move Copy next to it."

**Build these first:** 1, 2, 3, 4, 5, 9, 11, 12. The rest can follow.

All names and numbers are made up. They match across screens, so keep them as they are.

---

## Entry

### 1. Landing page (desktop first)

```text
Design the landing page for FinID, a website that gives gig workers, freelancers and daily earners a financial identity they can show to a lender.

Top bar: FinID wordmark on the left. "How it works", "Log in" and a filled "Get started" button on the right.

Opening section: headline "Your work is your financial identity." Below it: "Get one FinID that shows your income and work history, even without a salary slip." Filled button "Create my FinID" and text link "I'm a lender". Beside the text, show a large navy FinID card like a real ID card: Ravi Kumar, FIN-7K4P, Delivery partner.

How it works, three numbered steps in a row:
1. Create your FinID. Sign up with your name and type of work.
2. See your profile. Your income, score and progress in one place.
3. Share when you choose. A lender sees your details only after you allow it.

Two-sided section:
- For workers: "Understand your score, follow your income and get simple tips." Link "Create my FinID".
- For lenders: "Look up a FinID and review income, risk and repayment estimate, with the worker's permission." Link "Log in as a lender".

Common questions, as an expandable list: "Is this my CIBIL score?", "Who can see my details?", "Does a FinID guarantee a loan?"

Footer: FinID wordmark, and the line "FinID is a prototype. Its score is not an official credit bureau score."
```

### 2. Choose worker or lender (mobile first)

```text
Design the first login screen for FinID. Its only job is to ask who is logging in.

FinID wordmark at the top. Heading: "How do you want to log in?"

Two large, equal, tappable options, each with a simple line icon, a title, one sentence and an arrow:
- "I'm a worker": "See my FinID, income and score."
- "I'm a lender": "Look up a FinID and review a profile."

Tapping an option opens its login page straight away, so there is no extra Continue button.

Below: "New to FinID? Create an account". Back link to the home page at the top left.
```

### 3. Log in (mobile first)

```text
Design the worker login screen for FinID.

Back link at the top left. FinID wordmark. Heading: "Worker login". Under it: "Not a worker? Log in as a lender" as a text link.

Form with labels above the fields:
- Email
- Password, with a Show/Hide control
- "Forgot password?" link
- Full-width filled button "Log in"

Show the error state: an inline message above the button, with an icon, reading "Email or password is incorrect. Please try again."

Below the form: "New here? Create my FinID".
```

Then send this to get the lender version:

```text
Make a lender version of this screen. Heading "Lender login". The link under it reads "Not a lender? Log in as a worker". Change "Email" to "Work email", and the bottom line to "New lender? Create a lender account". Show it without the error message. Keep everything else the same.
```

### 4. Worker sign up and FinID created (mobile first)

```text
Design the worker sign-up screen for FinID.

Heading: "Create your FinID". Under it: "It takes about two minutes."

One short form with labels above the fields: Full name, Email, City, Type of work (dropdown showing "Delivery partner"), Password with the hint "At least 8 characters".

Full-width filled button: "Create my FinID". Below it: "Already have a FinID? Log in".
```

Then send this:

```text
Design the success screen that follows sign-up. Heading: "Your FinID is ready, Ravi". Show the large navy FinID card with Ravi Kumar, FIN-7K4P and Delivery partner. Outlined button "Copy FinID" under the card. Then the sentence "Lenders can see your details only when you allow it." Full-width filled button at the bottom: "Go to my home page".
```

---

## Worker side

### 5. Worker home (mobile first)

```text
Design the worker home screen for FinID. A delivery worker should understand it in five seconds. Bottom menu: Home (selected), Income, Insights, My FinID.

Top bar: "Hello, Ravi", an alerts bell with an unread dot, and a profile picture with initials RK.

In this order:

1. Navy FinID card: Ravi Kumar, large number FIN-7K4P, buttons "Copy" and "Share".

2. FinID score: large number 712 with the word "Good". A thin horizontal scale from 300 to 900 with a marker at 712. Text: "Up 18 points since last month". Link "What affects my score?". Small note: "Prototype score, not a CIBIL score."

3. Income, last 6 months, with a small "Demo data" tag: six bars labelled Jun ₹18,200, Jul ₹19,500, Aug ₹17,800, Sep ₹21,000, Oct ₹21,400, Nov ₹22,100. Text: "You earn about ₹20,000 a month." Under it, a green tag with a check icon, "Consistent", and "Every month was close to your average." Link "See all income".

4. Tips for you, two short rows:
- "Work more days": "You worked 14 days so far this month. Regular work can help your score."
- "Keep your rating above 4.5": "You're at 4.7 now."

5. Alerts, two newest with icon, title and date:
- "Fewer work days this week", 20 Dec
- "Your score went up 18 points", 1 Dec
Link "See all alerts".

The FinID card and score should be visible before scrolling.
```

### 6. Income (mobile first)

```text
Design the worker Income screen for FinID. Same top bar and bottom menu, with Income selected.

Heading: "Your income". Period switch: 3 months, 6 months (selected). "Demo data" tag beside it.

Main item: six-bar chart with values above the bars: Jun ₹18,200, Jul ₹19,500, Aug ₹17,800, Sep ₹21,000, Oct ₹21,400, Nov ₹22,100. A thin dashed line marks the average.

Under the chart, three plain figures in one row: Average ₹20,000. Lowest ₹17,800 (Aug). Highest ₹22,100 (Nov).

Consistency: green tag with check icon, "Consistent". "Your income stayed within about 11% of your average each month."

Month list, newest first. Each row shows the month, number of work days and amount: Nov 2026, 24 days, ₹22,100. Oct 2026, 23 days, ₹21,400. Continue for all six months.
```

### 7. Insights (mobile first)

```text
Design the worker Insights screen for FinID. It explains the score in everyday words. Same top bar and bottom menu, with Insights selected.

Heading: "Understand your score". Large number 712, "Good", on a thin horizontal 300 to 900 scale. "Updated 1 Dec 2026".

Section "Your score over time": simple line chart, Jun 668, Jul 675, Aug 672, Sep 686, Oct 694, Nov 712.

Section "What is helping", rows with a check icon:
- Income: "Your income is steady month to month."
- Customer rating: "4.7 out of 5."
- Work history: "2 years 4 months."

Section "What needs attention", rows with an information icon:
- Work days: "Fewer days than usual this week."
- Bill payments: "11 of your last 12 bills were paid on time."

Section "What you can do", two rows: "Work more days when you can" and "Keep your rating above 4.5".

Closing note: "These steps can help, but they do not guarantee a higher score or a loan."
```

### 8. Alerts (mobile first)

```text
Design the worker Alerts screen for FinID. Opened from the bell in the top bar, with a back arrow.

Heading: "Alerts". Text link "Mark all as read". Filter: All (selected), Unread.

List grouped by month, newest first. Each alert has an icon, a bold title, one sentence, a date and one text link. Unread alerts have a dot and bolder title.

- Amber, low activity: "Fewer work days this week". "You worked 2 days. You usually work 5." 20 Dec. Link "See tips". Unread.
- Blue, access request: "A lender wants to see your profile". "Demo Finance Co. sent a request." 18 Dec. Link "Review request". Unread.
- Red, missed payment: "Mobile bill not paid". "₹299 was due on 5 Dec and is marked unpaid." 6 Dec. Link "See details".
- Green, score up: "Your score went up 18 points". "It moved from 694 to 712." 1 Dec. Link "See why".

Then design the empty version: "No alerts right now. We'll tell you when something changes."
```

### 9. My FinID and sharing (mobile first)

```text
Design the worker My FinID screen for FinID. Same top bar and bottom menu, with My FinID selected.

Navy FinID card at the top: Ravi Kumar, FIN-7K4P, Delivery partner, Bengaluru, "Member since May 2026". Buttons "Copy" and "Share".

Section "Waiting for your answer": one highlighted row, "Demo Finance Co. wants to see your profile", 18 Dec, button "Review request".

Section "Who can see my profile": row "Asha Microcredit (demo)", "Can see income and score until 21 Jan 2027", text button "Stop sharing". Below: "Only lenders you allow can see your details."

Section "My details" with an Edit link: type of work Delivery partner, city Bengaluru, work history 2 years 4 months, customer rating 4.7.
```

Then send this:

```text
Design the screen that opens from "Review request". Heading: "Demo Finance Co. wants to see your profile". Sent 18 Dec 2026.

"They are asking to see": a checklist with switches, all on: Income history, FinID score, Work activity, Bill payments. Then "Access ends after 30 days. You can stop it any time."

Two equally visible, full-width buttons: filled "Allow access" and outlined "Don't allow".
```

### 10. Profile and settings (mobile first)

```text
Design the worker Profile screen for FinID, opened from the profile picture, with a back arrow.

Initials RK, Ravi Kumar, email. A simple list of rows with arrows: Personal details, Work details, Change password, Sharing and privacy. At the bottom, an outlined "Log out" button.
```

---

## Lender side

### 11. Lender search (desktop first)

```text
Design the lender home screen for FinID. Its one job is to look up a FinID. Left sidebar: FinID wordmark, Search (selected), Requests, History. Lender name "Anita Rao, Demo Finance Co." at the bottom with Log out.

Heading: "Look up a FinID". One large search field with placeholder "FIN-XXXX" and a filled "Search" button. Hint under it: "The worker can find this on their FinID card."

Below, "Recent profiles" as a simple table: Name, FinID, Access, Last viewed, and an Open link.
- Ravi Kumar, FIN-7K4P, "Access until 21 Jan 2027", 22 Dec 2026
- FIN-3T9W, name hidden, "Access ended", 10 Nov 2026
- FIN-8Q2M, name hidden, "Waiting for worker", 21 Dec 2026
```

Then send this:

```text
Show this screen after the lender searches FIN-5R6D without permission. Under the search field, one panel with a lock icon: "You need the worker's permission". Text: "If this FinID is active, the worker will be asked to share their profile. You'll see it here once they allow it." Checkboxes, all on: Income history, FinID score, Work activity, Bill payments. Filled button "Send request". Show no name or other personal details.

Also show a small field error for a wrongly typed ID: "Enter a FinID like FIN-7K4P."
```

### 12. Lender view of a worker (desktop first)

```text
Design the main lender screen for FinID: one worker's profile. Same sidebar, Search selected. A lender should grasp the result in ten seconds and then read the reasons.

Header: "Ravi Kumar", FIN-7K4P, Delivery partner, Bengaluru. Green tag "Access until 21 Jan 2027". Filled button "Save evaluation".

First row, three clearly separate results that each look different:
- "FinID score": 712, "Good", thin 300 to 900 scale. Note "Prototype score, not a bureau score".
- "Risk level": the word "Low" with a green shield icon and three steps, Low, Medium, High, with Low marked.
- "Repayment estimate": "82%", "Estimated chance of repaying on time", a simple horizontal bar. Note "Model estimate, not a guarantee".

Then a wide panel, "Suggested loan": "Up to ₹25,000 at 14% yearly interest". "About ₹2,245 a month for 12 months, around 11% of average income." Three short reasons: steady income, low risk level, good payment record. Tag "Illustrative". Note: "Based on demo rules. The final decision is yours."

Below, two columns:
- Left, wider, "Income, last 6 months" with "Demo data" tag: bars Jun ₹18,200, Jul ₹19,500, Aug ₹17,800, Sep ₹21,000, Oct ₹21,400, Nov ₹22,100. Under it: Average ₹20,000, Lowest ₹17,800, Highest ₹22,100.
- Right, "Behaviour summary", four labelled rows: Income "Consistent". Work days "About 22 a month". Customer rating "4.7 out of 5". Bill payments "11 of last 12 on time".
```

### 13. Lender requests and history (desktop first)

```text
Design the lender History screen for FinID. Same sidebar, History selected.

Heading: "Evaluation history". Search field "Search by name or FinID" and a risk filter: All, Low, Medium, High.

Table: Date, Name, FinID, Score, Risk level, Repayment estimate, and an Open link. Five rows:
- 22 Dec 2026, Ravi Kumar, FIN-7K4P, 712, Low, 82%
- 10 Nov 2026, name hidden, FIN-3T9W, "Access ended", and a dash for score, risk and estimate
- 6 Nov 2026, Suresh Patil, FIN-7M2D, 640, Medium, 67%
- 2 Nov 2026, Imran Shaikh, FIN-6H4C, 548, High, 41%
- 28 Oct 2026, Lakshmi Devi, FIN-9B4X, "Not enough information", "Not available", "Not available"

Risk level always shows a word and an icon, never color alone.
```

Then send this:

```text
Using the same layout, design the Requests screen, with Requests selected. Heading "Access requests". Filter: All, Waiting, Allowed, Declined, Ended. Table: FinID, Name (hidden unless allowed), Asked on, Status, and one action. Show one row for each status. Only Allowed rows have an "Open profile" link.
```

---

## New worker with no data yet

### 14. Worker home, first day (mobile first)

```text
Design the FinID worker home screen for someone who joined today. Keep the same layout as the normal worker home.

- Navy FinID card as usual: Sunita Pal, FIN-2M8J.
- Score area: "Your score isn't ready yet". "Add your income so we can work it out." No number and no marker on the scale.
- Income area: "No income added yet". Filled button "Add income".
- Alerts: "No alerts right now."

It should feel like a friendly start, not like something went wrong.
```

---

## Make the other size

Desktop version of a worker screen:

```text
Make a desktop version of this screen. Replace the bottom menu with a slim left sidebar: Home, My FinID, Income, Insights, Alerts, Profile, with Log out at the bottom. Keep the same content, wording and order of importance. On Home, put the FinID card and score side by side, income full width below, then tips and alerts side by side.
```

Mobile version of the landing page:

```text
Make a mobile version of this page. Single column, with the FinID card directly under the headline and buttons. Steps stack vertically. Buttons are full width. Put the top links in a menu, but keep "Log in" visible.
```

Mobile version of a lender screen:

```text
Make a mobile version of this screen. Replace the sidebar with a bottom menu: Search, Requests, History. Turn each table row into a stacked row with the name and FinID first. On the worker profile, stack score, risk level and repayment estimate as three separate items, then the suggested loan, then income, then behaviour. Nothing should scroll sideways.
```

Desktop version of a login or sign-up screen:

```text
Make a desktop version of this screen. Keep the form in a single column about 420px wide, with the FinID wordmark at the top left of the page and plenty of empty space around it. Keep the same content.
```
