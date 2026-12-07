import { InquiryError, getOwnerInquiry, listOwnerInquiries, updateOwnerInquiryStatus } from "../services/inquiryService.js";
import {
  getOwnerAnalytics,
  getOwnerDashboard,
  getOwnerProfile,
  OwnerError,
  updateOwnerProfile,
} from "../services/ownerService.js";

function handleError(error, response, next) {
  if (error instanceof OwnerError || error instanceof InquiryError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  }
  return next(error);
}

export async function dashboard(request, response, next) {
  try {
    const data = await getOwnerDashboard(request.authUser.id);
    return response.json({ dashboard: data });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function analytics(request, response, next) {
  try {
    const data = await getOwnerAnalytics(request.authUser.id);
    return response.json({ analytics: data });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function profileGet(request, response, next) {
  try {
    const profile = await getOwnerProfile(request.authUser.id);
    return response.json({ profile });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function profileUpdate(request, response, next) {
  try {
    const profile = await updateOwnerProfile(request.authUser.id, request.body);
    return response.json({ message: "Profile updated.", profile });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function inquiriesList(request, response, next) {
  try {
    const data = await listOwnerInquiries(request.authUser.id, request.inquiryPagination);
    return response.json(data);
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function inquiryGet(request, response, next) {
  try {
    const inquiry = await getOwnerInquiry(request.authUser.id, request.params.id);
    return response.json({ inquiry });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function inquiryStatusUpdate(request, response, next) {
  try {
    const inquiry = await updateOwnerInquiryStatus(
      request.authUser.id,
      request.params.id,
      request.body.status,
    );
    return response.json({ message: "Inquiry status updated.", inquiry });
  } catch (error) {
    return handleError(error, response, next);
  }
}
