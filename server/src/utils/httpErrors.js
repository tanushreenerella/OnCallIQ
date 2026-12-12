function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const notFound = (message) => httpError(404, message);
const conflict = (message) => httpError(409, message);

module.exports = { httpError, notFound, conflict };
