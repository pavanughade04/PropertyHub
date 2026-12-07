import {
  addOwnerImage,
  approveProperty,
  createOwnerProperty,
  deleteOwnerImage,
  deleteOwnerProperty,
  getAdminProperty,
  getOwnerProperty,
  getPublicProperty,
  listAmenities,
  listOwnerProperties,
  listPendingProperties,
  PropertyError,
  rejectProperty,
  setOwnerPrimaryImage,
  updateOwnerProperty,
  updateOwnerAvailability,
} from "../services/propertyService.js";
import { createPropertyInquiry, InquiryError } from "../services/inquiryService.js";
import { PropertyViewError, recordPublicPropertyView } from "../services/propertyViewService.js";
import { searchPublicProperties } from "../services/propertySearchService.js";

function handleError(error, response, next) {
  if (error instanceof PropertyError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  }
  return next(error);
}

export async function ownerList(request, response, next) {
  try {
    const properties = await listOwnerProperties(request.authUser.id);
    return response.json({ properties });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerGet(request, response, next) {
  try {
    const property = await getOwnerProperty(request.authUser.id, request.params.id);
    return response.json({ property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerCreate(request, response, next) {
  try {
    const property = await createOwnerProperty(request.authUser.id, request.body);
    return response.status(201).json({ message: "Property submitted for review.", property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerUpdate(request, response, next) {
  try {
    const property = await updateOwnerProperty(request.authUser.id, request.params.id, request.body);
    return response.json({ message: "Property updated and returned to review.", property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerAvailabilityUpdate(request, response, next) {
  try {
    const property = await updateOwnerAvailability(
      request.authUser.id,
      request.params.id,
      request.body.status,
    );
    return response.json({ message: "Property availability updated.", property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerDelete(request, response, next) {
  try {
    await deleteOwnerProperty(request.authUser.id, request.params.id);
    return response.json({ message: "Property deleted." });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerImageAdd(request, response, next) {
  try {
    const image = await addOwnerImage(request.authUser.id, request.params.id, request.body);
    return response.status(201).json({
      message: "Image URL added. The property is pending review.",
      image,
    });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerImageSetPrimary(request, response, next) {
  try {
    await setOwnerPrimaryImage(request.authUser.id, request.params.id, request.params.imageId);
    return response.json({ message: "Primary image updated. The property is pending review." });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function ownerImageDelete(request, response, next) {
  try {
    await deleteOwnerImage(request.authUser.id, request.params.id, request.params.imageId);
    return response.json({ message: "Image removed. The property is pending review." });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function adminPendingList(_request, response, next) {
  try {
    const properties = await listPendingProperties();
    return response.json({ properties });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function adminGet(request, response, next) {
  try {
    const property = await getAdminProperty(request.params.id);
    return response.json({ property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function adminApprove(request, response, next) {
  try {
    const property = await approveProperty(request.params.id, request.authUser.id);
    return response.json({ message: "Property approved.", property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function adminReject(request, response, next) {
  try {
    const property = await rejectProperty(request.params.id, request.authUser.id, request.body.reason);
    return response.json({ message: "Property rejected.", property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function publicDetail(request, response, next) {
  try {
    const property = await getPublicProperty(request.params.slug);
    return response.json({ property });
  } catch (error) {
    return handleError(error, response, next);
  }
}

function handlePublicFeatureError(error, response, next) {
  if (error instanceof PropertyViewError || error instanceof InquiryError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  }
  return next(error);
}

export async function publicViewRecord(request, response, next) {
  try {
    const result = await recordPublicPropertyView({
      propertyId: request.params.propertyId,
      sessionId: request.sessionID,
      session: request.session,
      authUser: request.authUser,
    });
    return response.status(result.recorded ? 201 : 200).json(result);
  } catch (error) {
    return handlePublicFeatureError(error, response, next);
  }
}

export async function publicInquiryCreate(request, response, next) {
  try {
    const inquiry = await createPropertyInquiry(request.params.propertyId, {
      authUser: request.authUser,
      body: request.body,
    });
    return response.status(201).json({ message: "Your inquiry was sent to the property owner.", inquiry });
  } catch (error) {
    return handlePublicFeatureError(error, response, next);
  }
}

export async function publicSearch(request, response, next) {
  try {
    const data = await searchPublicProperties(request.propertySearchFilters);
    return response.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function publicAmenities(_request, response, next) {
  try {
    const amenities = await listAmenities();
    return response.json({ amenities });
  } catch (error) {
    return handleError(error, response, next);
  }
}
