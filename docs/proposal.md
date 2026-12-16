# Loan Tracker

*Proposal*

## Cover information

| Item              | Details                                                                           |
|:------------------|:----------------------------------------------------------------------------------|
| Project title     | Loan Tracker                                                                      |
| Class / Group     | WEP A / Group 4                                                                   |
| Members and roles | MengHong Khon: Backend · Dalen Somart: Team lead / DevOps · Sreymom Mao: Frontend |
| Follow-up teacher | Yen Yon                                                                           |
| Date              | 22 December 2026                                                                  |

## 1. Introduction

Giving loans is a common activity for small lending businesses and
individuals. Lenders need to manage borrower information, loan amounts,
interest, payment dates, and remaining balances. Recording this
information in notebooks or separate files can make it difficult to find
and manage data.

Our team has studied the challenges of loan management, such as
incorrect records, difficult interest calculations, late payments,
duplicate data, and missing payment history.

Therefore, our team plans to develop Loan Tracker, a web application
that helps lenders manage borrower information, loans, interest,
payments, and reports more easily and efficiently. This proposal
explains our project goals, system features, team responsibilities,
timeline, and possible risks.

## 2. Problem statement

Managing loans manually can create several problems for small lenders
and loan-management teams. Based on our survey results and problem
review, we identified four main challenges.

**Evidence of the problems:**

- **Borrower and Loan Information:** Difficult to organize borrower
  information; records may be incomplete or duplicated; difficult to
  find and update loan information.
- **Interest and Balance Calculation:** Difficult to calculate interest
  manually; possible mistakes when calculating total repayment;
  difficult to know the remaining loan balance.
- **Payment Tracking and Due Dates:** Difficult to track repayment
  history; users may forget payment due dates; difficult to manage
  partial and overdue payments.
- **Data Management and Reports:** Paper records can be lost or damaged;
  difficult to keep information secure; time-consuming to prepare
  financial reports.

### Impact of These Problems

These challenges may lead to calculation mistakes, wasted time and
additional work, lost or incorrect information, and confusion between
borrowers and staff. Therefore, we need a simple loan management system
that helps users organize borrower information, calculate interest,
track repayments, manage due dates, and monitor remaining loan balances
accurately.

## 3. Objectives

By the final presentation, LoanTrack will aim to meet these objectives:

| Objective                             | How we will check it at the demo                                                                                        |
|:--------------------------------------|:------------------------------------------------------------------------------------------------------------------------|
| Record borrower information           | Create a borrower with required details and find that borrower in the borrower list.                                    |
| Record and calculate a loan           | Create a loan with an amount, interest rate, and due date; show the calculated amount using the agreed project formula. |
| Track repayments                      | Add a payment and show the updated amount paid and remaining balance.                                                   |
| Find overdue loans and view a summary | Show loans past their due date and display totals for loans and unpaid balances.                                        |

## 4. Proposed solution

LoanTrack will be a web application for a small lender or
loan-management team. It will help users manage borrower information,
create loan records, calculate interest, record repayments, and check
overdue loans. The system will keep important information in one place
to reduce manual work and make loan management easier.

**How it works:**

1.  The user signs in to the system.
2.  The user adds a borrower with basic details such as name and phone
    number.
3.  The user creates a loan for that borrower, including the loan
    amount, interest rate, start date, and due date.
4.  The system calculates the expected repayment using the formula
    selected by the team and displays the loan details.
5.  When the borrower pays, the user records the payment date and
    amount. The system updates the paid amount and remaining balance.
6.  The user checks the dashboard to see total loans, paid amounts,
    remaining balances, and overdue loans.
7.  The user can view the payment history of each loan to check previous
    transactions.

**Technologies we plan to use:**

| Part                          | Technology                                  |
|:------------------------------|:--------------------------------------------|
| Front-end                     | HTML, CSS, JavaScript                       |
| Back-end API                  | Node.js with Express                        |
| Database                      | PostgreSQL                                  |
| API testing                   | Postman                                     |
| Teamwork and project tracking | GitHub repository and GitHub Projects board |

**Options we compared:**

| Option                            | Good points                                                                                                       | Weak points                                                                                                    |
|:----------------------------------|:------------------------------------------------------------------------------------------------------------------|:---------------------------------------------------------------------------------------------------------------|
| A. Paper notebook or spreadsheet  | Easy to start; familiar; low cost.                                                                                | Users must calculate and update records by hand; information can be missed or duplicated or difficult to find. |
| B. Use existing loan software     | May already have many useful features for managing loans.                                                         | May cost money; may include more features than a small lender needs.                                           |
| C. Build our own web app (chosen) | Fits our selected problems; keeps loans and payments information together, and helps us practice web development. | Takes time to build, test, and protect the data.                                                               |

We chose option C because it focuses on the main problems identified in
our survey and problem review: keeping records accurate, calculating
interest, tracking repayments, checking remaining balances, and managing
overdue loans.

We will keep the first version simple and focus on the most important
features, including borrower management, loan management, automatic
interest calculation, payment tracking, and a dashboard.

Advanced features such as SMS or Telegram reminders, offline use,
multiple currencies, collateral tracking, advanced accounting reports,
and detailed audit logs can be considered in the future if time and
resources allow.

## 5. Team roles and timeline

**Team roles:**

| Member        | Role                 | Main responsibilities                                                                  |
|:--------------|:---------------------|:---------------------------------------------------------------------------------------|
| Menghong Khon | Back-end developer   | Build the Express API, database connection, and loan/payment operations.               |
| Dalen Somart  | Team lead and DevOps | Plan tasks, deploy with AWS, check calculations, and prepare documentation and slides. |
| Sreymom Mao   | Front-end developer  | Build the pages and forms for borrowers, loans, payments, and the dashboard.           |

Each task will have one owner on our GitHub Projects board. Team members
will review each other’s work and all members will contribute code, or
documentation.

**Timeline:**

| Week   | Main work                                                                                                                          | Result at the end of the week                                                           |
|:-------|:-----------------------------------------------------------------------------------------------------------------------------------|:----------------------------------------------------------------------------------------|
| W51    | Create survey; write the proposal; create the GitHub repository and project board; plan the database and first pages.              | Proposal ready for teacher check-in; user research recorded; project tasks assigned.    |
| W52    | Build borrower and loan records; add payment recording; connect the front-end to the API; test important actions and calculations. | A working version can create borrowers and loans, record payments, and update balances. |
| W53/W1 | Finish the dashboard and overdue list; test the full workflow; fix bugs; prepare slides and practise the demo.                     | Final working demo, tested project, and presentation ready.                             |

## 6. Risks

| Risk                                                               | Likelihood | Our plan                                                                                                           |
|:-------------------------------------------------------------------|:-----------|:-------------------------------------------------------------------------------------------------------------------|
| The team may not understand the interest calculation correctly.    | Medium     | Agree on one simple formula with the teacher before coding; test it with sample values.                            |
| The front-end and back-end may not connect correctly.              | Medium     | Test API routes with Postman first, then connect them to the pages.                                                |
| A team member may be absent or fall behind.                        | Medium     | Give every task one owner, write notes on GitHub, and share progress regularly.                                    |
| Loan or borrower information may be changed or exposed by mistake. | Medium     | Use login, limit access to the main user, validate inputs, and avoid using real private borrower data in the demo. |

## 7. Conclusion

LoanTrack aims to solve common problems in managing loans, especially
incorrect records, difficult repayment tracking, and missed due dates.
Our review shows that a simple web app can help keep borrower, loan, and
payment information together. We will confirm the most important needs
by speaking with at least three real users before development.

**Expected benefits:**

- Lenders can find borrower and loan information more easily.
- Payment records and remaining balances are clearer.
- Users can identify overdue loans and prepare simple summaries.

We believe this project is worth building because it focuses on a real
management problem and has a small, achievable first version that our
team can complete and demonstrate.
