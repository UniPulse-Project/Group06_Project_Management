export const hasAdminAccess = user => Boolean(user && (
  ['superadmin', 'developer', 'coordinator'].includes(user.role) || user.adminRoles?.length
));
export const canManageAttendance = (user, event) => Boolean(user && (
  Number(user.id) === Number(event.organizerId) || ['superadmin', 'coordinator'].includes(user.role)
  || user.adminRoles?.some(role => role.permissions?.events?.includes('manage'))
));
export const registrationBlock = (event, user, now = Date.now()) => {
  if (Number(event.organizerId) === Number(user?.id)) return 'Your event';
  if (event.status !== 'approved') return 'Not open for registration';
  if (!(new Date(event.date).getTime() > now)) return 'Registration closed';
  if (Number(event.registeredCount) >= Number(event.maxParticipants)) return 'Event full';
  return '';
};

// A nested button or link retains its own action rather than opening the card.
export const eventCardProps = (navigate, id, title) => ({
  tabIndex: 0,
  'aria-label': `View ${title}`,
  onClick: e => {
    if (!e.target.closest('button, a, input, select')) navigate(`/events/${id}`);
  },
  onKeyDown: e => {
    if (e.target === e.currentTarget && ['Enter', ' '].includes(e.key)) {
      e.preventDefault(); navigate(`/events/${id}`);
    }
  },
});
