function requiredEnvironmentVariable(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

module.exports = {
  sessionSecret: requiredEnvironmentVariable('SESSION_SECRET'),
  database: {
    user: requiredEnvironmentVariable('DB_USER'),
    password: requiredEnvironmentVariable('DB_PASSWORD'),
    connectString: requiredEnvironmentVariable('DB_CONNECT_STRING'),
  },
};
