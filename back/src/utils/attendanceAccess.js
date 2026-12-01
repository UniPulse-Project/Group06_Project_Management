export const canManageAttendance = (user, event) => Boolean(user && (
  Number(user.id) === Number(event.organizerId)
  || ['superadmin', 'coordinator'].includes(user.role)
  || user.adminRoles?.some(role => role.permissions?.events?.includes('manage'))
));
