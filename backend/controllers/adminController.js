import {
  changeAdminPassword,
  getAdminAnalytics,
  getAdminDashboard,
  getAdminInquiries,
  getAdminProfile,
  getAdminUser,
  listAdminAuditLogs,
  listAdminInquiries,
  listAdminProperties,
  listAdminUsers,
  setAdminUserStatus,
  updateAdminProfile,
  AdminError,
} from "../services/adminService.js";

function handleError(error, response, next) {
  if (error instanceof AdminError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  }
  return next(error);
}

export async function dashboard(_request, response, next) {
  try { return response.json({ dashboard: await getAdminDashboard() }); }
  catch (error) { return handleError(error, response, next); }
}

export async function usersList(request, response, next) {
  try { return response.json(await listAdminUsers(request.adminFilters)); }
  catch (error) { return handleError(error, response, next); }
}

export async function userGet(request, response, next) {
  try { return response.json({ user: await getAdminUser(request.params.id) }); }
  catch (error) { return handleError(error, response, next); }
}

export async function userStatusUpdate(request, response, next) {
  try {
    const user = await setAdminUserStatus(request.authUser.id, request.params.id, request.body.isActive);
    return response.json({ message: request.body.isActive ? "Account activated." : "Account deactivated.", user });
  } catch (error) { return handleError(error, response, next); }
}

export async function propertiesList(request, response, next) {
  try {
    const filters = {
      q: request.query.q?.trim() || null,
      status: request.query.status || null,
      page: Number(request.query.page) || 1,
      limit: Number(request.query.limit) || 12,
    };
    return response.json(await listAdminProperties(filters));
  } catch (error) { return handleError(error, response, next); }
}

export async function inquiriesList(request, response, next) {
  try {
    const filters = {
      q: request.query.q?.trim() || null,
      status: request.query.status || null,
      from: request.query.from || null,
      to: request.query.to || null,
      page: Number(request.query.page) || 1,
      limit: Number(request.query.limit) || 12,
    };
    return response.json(await listAdminInquiries(filters));
  } catch (error) { return handleError(error, response, next); }
}

export async function inquiryGet(request, response, next) {
  try { return response.json({ inquiry: await getAdminInquiries(request.params.id) }); }
  catch (error) { return handleError(error, response, next); }
}

export async function analytics(request, response, next) {
  try { return response.json({ analytics: await getAdminAnalytics(request.query) }); }
  catch (error) { return handleError(error, response, next); }
}

export async function auditLogs(request, response, next) {
  try {
    const filters = {
      action: request.query.action || null,
      from: request.query.from || null,
      to: request.query.to || null,
      page: Number(request.query.page) || 1,
      limit: Number(request.query.limit) || 12,
    };
    return response.json(await listAdminAuditLogs(filters));
  } catch (error) { return handleError(error, response, next); }
}

export async function profileGet(request, response, next) {
  try { return response.json({ profile: await getAdminProfile(request.authUser.id) }); }
  catch (error) { return handleError(error, response, next); }
}

export async function profileUpdate(request, response, next) {
  try { return response.json({ message: "Profile updated.", profile: await updateAdminProfile(request.authUser.id, request.body) }); }
  catch (error) { return handleError(error, response, next); }
}

export async function passwordUpdate(request, response, next) {
  try {
    await changeAdminPassword(request.authUser.id, request.body.currentPassword, request.body.newPassword);
    return response.json({ message: "Password changed successfully." });
  } catch (error) { return handleError(error, response, next); }
}
