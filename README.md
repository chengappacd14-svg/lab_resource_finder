# Lab Resource Finder

Borrow-request system for college labs. Students search equipment and send requests; admins approve, issue and take returns.
Stack: HTML/CSS/JS frontend, Node.js + Express backend, MongoDB (Mongoose), JWT login.

```
lab_resource_finder/
├── render.yaml              (optional Render setup)
├── backend/
│   ├── .env                 <- add your MongoDB URL, JWT secret and registration key here
│   ├── server.js
│   ├── uploads/             (equipment photos and manuals)
│   └── src/ config, middleware, models, routes, utils
└── frontend/
    ├── CSS/  JS/  images/
    ├── login/               (login page)
    ├── student/  admin/
    └── register-portal/     (private page for registering people)
```

## Run on your computer

1. Open `backend/.env` and replace the three `PASTE_...` values:
   - `MONGO_URI`: your MongoDB connection URL
   - `JWT_SECRET`: a long random string
   - `REGISTRATION_KEY`: any long private phrase (it unlocks the register page)
   Random string generator: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
2. In a terminal:
   ```
   cd backend
   npm install
   npm start
   ```
3. The database starts empty. Open **http://localhost:5000/register-portal/register.html**, enter your registration key, and register your first **admin**. Then register students one by one (USN + date of birth).
4. Log in at http://localhost:5000

The register page is not linked from the login page. To change its address, rename the `frontend/register-portal` folder to anything you like.
Once an admin exists, the admin sidebar also has **Register users**, which can add students in bulk from a CSV (`name,usn,dob`) and delete users.

## Deploy on Render

1. Push the project to GitHub (`backend/.env` is gitignored, so your secrets stay local).
2. In MongoDB Atlas > Network Access, allow `0.0.0.0/0`.
3. On Render create a **Web Service** from the repo with root directory `backend`, build command `npm install`, start command `npm start`. (Or use New > Blueprint, which reads `render.yaml`.)
4. In Render's Environment settings add `MONGO_URI`, `JWT_SECRET` and `REGISTRATION_KEY`.
5. Open `https://<your-service>.onrender.com/register-portal/register.html` to register people on the live site.

Free Render services sleep when idle (first load can be slow) and uploaded photos/manuals are deleted when the service restarts.

## Rules enforced by the server

- Approve: available quantity goes down. Reject or cancel: no change.
- Return in good condition: quantity goes back up. Damaged: not added back, counted in the damaged list.
- Available quantity 0 shows an "Out of Stock" badge.
- Issued and past the return date is Overdue.
- Borrow date not in the past, return date after borrow date, at most `MAX_BORROW_DAYS` days, quantity not above what is available.
- Students only see and cancel their own pending requests. Admin routes reject student tokens.
- Maintenance In Progress sets the equipment to Under Maintenance; Completed sets it back to Available.
- Dates of birth and passwords are stored only as bcrypt hashes.
