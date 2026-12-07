import {
  addCustomerFavorite,
  checkCustomerFavorite,
  CustomerError,
  getCustomerDashboard,
  getCustomerProfile,
  listCustomerFavorites,
  listCustomerRecentlyViewed,
  recordCustomerPropertyView,
  removeCustomerFavorite,
  updateCustomerProfile,
} from "../services/customerService.js";

function handleError(error, response, next) {
  if (error instanceof CustomerError) {
    return response.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
  }
  return next(error);
}

export async function dashboard(request, response, next) {
  try {
    const data = await getCustomerDashboard(request.authUser.id);
    return response.json({ dashboard: data });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function profileGet(request, response, next) {
  try {
    const profile = await getCustomerProfile(request.authUser.id);
    return response.json({ profile });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function profileUpdate(request, response, next) {
  try {
    const profile = await updateCustomerProfile(request.authUser.id, request.body);
    return response.json({ message: "Profile updated.", profile });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function favoritesList(request, response, next) {
  try {
    const data = await listCustomerFavorites(request.authUser.id, request.customerPagination);
    return response.json(data);
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function favoriteCheck(request, response, next) {
  try {
    const isFavorite = await checkCustomerFavorite(request.authUser.id, request.params.propertyId);
    return response.json({ isFavorite });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function favoriteAdd(request, response, next) {
  try {
    const favorite = await addCustomerFavorite(request.authUser.id, request.params.propertyId);
    return response.status(favorite.created ? 201 : 200).json({
      message: favorite.created ? "Property saved." : "Property is already saved.",
      favorite: { propertyId: favorite.propertyId, isFavorite: true },
    });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function favoriteDelete(request, response, next) {
  try {
    await removeCustomerFavorite(request.authUser.id, request.params.propertyId);
    return response.json({ message: "Property removed from saved properties.", isFavorite: false });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function recentlyViewedList(request, response, next) {
  try {
    const properties = await listCustomerRecentlyViewed(request.authUser.id);
    return response.json({ properties });
  } catch (error) {
    return handleError(error, response, next);
  }
}

export async function recentlyViewedRecord(request, response, next) {
  try {
    const viewedAt = await recordCustomerPropertyView(request.authUser.id, request.params.propertyId);
    return response.json({ message: "Property view recorded.", viewedAt });
  } catch (error) {
    return handleError(error, response, next);
  }
}
