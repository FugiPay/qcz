// Short codes people can quote as a payment reference
export const reqCode = (r) => `QCZ-${String(r._id).slice(-6).toUpperCase()}`;
export const provCode = (p) => `P-${String(p._id).slice(-6).toUpperCase()}`;
