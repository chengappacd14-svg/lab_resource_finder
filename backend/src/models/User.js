const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Students log in with USN + date of birth, admins with username + password.
// The date of birth / password is stored only as a bcrypt hash in passwordHash.
const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['student', 'admin'], required: true },
    name: { type: String, required: true, trim: true },
    usn: { type: String, uppercase: true, trim: true, unique: true, sparse: true },
    username: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

userSchema.methods.matches = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};
userSchema.statics.hash = (plain) => bcrypt.hash(String(plain), 10);

module.exports = mongoose.model('User', userSchema);
