UPDATE admin_roles
SET permissions = JSON_SET(
  COALESCE(permissions, JSON_OBJECT()),
  '$.system',
  JSON_ARRAY('query', 'backup')
)
WHERE name = 'Developer';
