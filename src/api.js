const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:8787/api/food-places";


// Retrieve food places from Cloudflare
export async function getFoodPlaces() {

  const response = await fetch(API_URL);

  if (!response.ok) {
    throw new Error(
      "Unable to retrieve food places."
    );
  }

  const data = await response.json();

  // Convert SQLite integers into JavaScript booleans
  return data.map((place) => ({
    ...place,

    price: Number(place.price),
    lat: Number(place.lat),
    lng: Number(place.lng),

    halal: Boolean(place.halal),
    vegetarian: Boolean(place.vegetarian),
    vegan: Boolean(place.vegan)
  }));
}


// Submit a new food place
export async function createFoodPlace(place) {

  const response = await fetch(API_URL, {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify(place)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || "Unable to save food place."
    );
  }

  return data;
}