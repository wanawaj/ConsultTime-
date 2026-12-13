export const USER_COLUMNS = `
  id, role, first_name AS "firstName", last_name AS "lastName",
  middle_name AS "middleName", student_id AS "studentId", email,
  college, program, year_level AS "yearLevel", department, position, subjects, office,
  phone_number AS "phoneNumber", backup_email AS "backupEmail",
  about_me AS "aboutMe", profile_photo AS "profilePhoto", cover_photo AS "coverPhoto",
  email_verified_at AS "emailVerifiedAt", (staff_recovery_email=email AND role IN ('faculty','admin')) AS "staffRecoveryEnabled", account_status AS "accountStatus"
`;

export async function userById(pool, id) {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM ct_users WHERE id = $1`, [id]);
  return rows[0] || null;
}

// Staff are privately provisioned; unlike students they do not require email OTP.
// Keep directory, availability lookup and appointment eligibility on the same rule.
const ACTIVE_FACULTY = "role = 'faculty' AND account_status='active'";
export async function isBookableFaculty(pool, id) {
  if (typeof id !== 'string' || !id || id.length > 80) return false;
  const { rowCount } = await pool.query(`SELECT 1 FROM ct_users WHERE id = $1 AND ${ACTIVE_FACULTY}`, [id]);
  return rowCount > 0;
}

// Only public-facing faculty fields; backup email and phone numbers stay private.
export async function facultyList(pool) {
  const { rows } = await pool.query(`
    SELECT id, role, first_name AS "firstName", last_name AS "lastName",
           email, department, position, subjects, office, profile_photo AS "profilePhoto"
    FROM ct_users WHERE ${ACTIVE_FACULTY} ORDER BY last_name, first_name
  `);
  return rows;
}
