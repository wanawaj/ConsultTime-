export const USER_COLUMNS = `
  id, role, first_name AS "firstName", last_name AS "lastName",
  middle_name AS "middleName", student_id AS "studentId", email,
  college, program, year_level AS "yearLevel", department, position,
  phone_number AS "phoneNumber", backup_email AS "backupEmail",
  about_me AS "aboutMe", profile_photo AS "profilePhoto", cover_photo AS "coverPhoto",
  email_verified_at AS "emailVerifiedAt", account_status AS "accountStatus"
`;

export async function userById(pool, id) {
  const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM ct_users WHERE id = $1`, [id]);
  return rows[0] || null;
}

// Only public-facing faculty fields; backup email and phone numbers stay private.
export async function facultyList(pool) {
  const { rows } = await pool.query(`
    SELECT id, role, first_name AS "firstName", last_name AS "lastName",
           email, department, position, profile_photo AS "profilePhoto"
    FROM ct_users WHERE role = 'faculty' AND account_status='active' AND email_verified_at IS NOT NULL AND lower(email) ~ '^[^@[:space:]]+@wmsu[.]edu[.]ph$' ORDER BY last_name, first_name
  `);
  return rows;
}
