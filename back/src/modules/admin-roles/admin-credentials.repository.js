import pool from '../../config/database.js';

export const findAllGroupedByRole = async () => {
  const [rows] = await pool.query(
    `SELECT ar.id as roleId, ar.name as roleName, ar.description,
            u.id as userId, u.fullName, u.username, u.email
     FROM admin_roles ar
     JOIN user_admin_roles uar ON ar.id = uar.roleId
     JOIN users u ON uar.userId = u.id
     ORDER BY ar.name ASC, u.fullName ASC`
  );

  const grouped = {};
  for (const row of rows) {
    if (!grouped[row.roleId]) {
      grouped[row.roleId] = {
        roleId: row.roleId,
        roleName: row.roleName,
        description: row.description,
        accounts: [],
      };
    }
    grouped[row.roleId].accounts.push({
      userId: row.userId,
      fullName: row.fullName,
      username: row.username,
      email: row.email,
    });
  }

  return Object.values(grouped);
};
