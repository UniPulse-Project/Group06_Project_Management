export const checkinWindow = (event, config) => {
  const date = new Date(event.date).getTime();
  return { opensAt: date - config.opensHoursBefore * 3600000, closesAt: date + config.closesHoursAfter * 3600000 };
};

export const attendanceStatus = (status, event, closesHoursAfter, now = Date.now()) =>
  status === 'Registered' && event.status === 'approved'
    && now > new Date(event.date).getTime() + closesHoursAfter * 3600000
    ? 'Missing' : status;
