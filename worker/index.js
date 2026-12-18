// Origins permitted to access the API from a browser
const ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://nathanleroy.github.io"
  ];
  
  
  // Generate CORS headers
  function getCorsHeaders(request) {
    const origin = request.headers.get("Origin");
  
    const headers = {
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
  
    if (ALLOWED_ORIGINS.includes(origin)) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
  
    return headers;
  }
  
  
  // Generate a JSON response
  function jsonResponse(data, status, headers) {
    return new Response(JSON.stringify(data), {
      status: status,
      headers: {
        "Content-Type": "application/json",
        ...headers
      }
    });
  }
  
  
  // Main Cloudflare Worker
  export default {
    async fetch(request, env) {
  
      const url = new URL(request.url);
      const corsHeaders = getCorsHeaders(request);
  
      // Handle browser preflight requests
      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: corsHeaders
        });
      }
  
      // Reject unknown API routes
      if (url.pathname !== "/api/food-places") {
        return jsonResponse(
          { error: "Endpoint not found." },
          404,
          corsHeaders
        );
      }
  
      try {
  
        // ========================================
        // GET: Retrieve all food places
        // ========================================
  
        if (request.method === "GET") {
  
          const { results } = await env.DB
            .prepare(`
              SELECT *
              FROM food_places
              ORDER BY date DESC, id DESC
            `)
            .all();
  
          return jsonResponse(
            results,
            200,
            corsHeaders
          );
        }
  
  
        // ========================================
        // POST: Add a new food place
        // ========================================
  
        if (request.method === "POST") {
  
          let place;
  
          try {
            place = await request.json();
          } catch {
            return jsonResponse(
              { error: "Invalid JSON." },
              400,
              corsHeaders
            );
          }
  
          if (!place || typeof place !== "object") {
            return jsonResponse(
              { error: "Invalid submission." },
              400,
              corsHeaders
            );
          }
  
          const price = Number(place.price);
          const lat = Number(place.lat);
          const lng = Number(place.lng);
  
          // Validate required text fields
          if (
            typeof place.restaurant !== "string" ||
            !place.restaurant.trim() ||
            place.restaurant.length > 150 ||
  
            typeof place.meal !== "string" ||
            !place.meal.trim() ||
            place.meal.length > 150 ||
  
            typeof place.vendor !== "string" ||
            !place.vendor.trim() ||
            place.vendor.length > 100
          ) {
            return jsonResponse(
              { error: "Invalid restaurant, meal, or vendor." },
              400,
              corsHeaders
            );
          }
  
          // Validate price
          if (
            place.price == null ||
            String(place.price).trim() === "" ||
            !Number.isFinite(price) ||
            price < 0 ||
            price > 1000
          ) {
            return jsonResponse(
              { error: "Invalid price." },
              400,
              corsHeaders
            );
          }
  
          // Validate coordinates
          if (
            place.lat == null ||
            place.lng == null ||
            String(place.lat).trim() === "" ||
            String(place.lng).trim() === "" ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 ||
            lat > 90 ||
            lng < -180 ||
            lng > 180
          ) {
            return jsonResponse(
              { error: "Invalid coordinates." },
              400,
              corsHeaders
            );
          }
  
          // Validate comment
          const comment = place.comment ?? "";
  
          if (
            typeof comment !== "string" ||
            comment.length > 1000
          ) {
            return jsonResponse(
              { error: "Invalid comment." },
              400,
              corsHeaders
            );
          }
  
          // Insert the submission into D1
          const result = await env.DB
            .prepare(`
              INSERT INTO food_places (
                restaurant,
                meal,
                vendor,
                price,
                comment,
                halal,
                vegetarian,
                vegan,
                lat,
                lng
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .bind(
              place.restaurant.trim(),
              place.meal.trim(),
              place.vendor.trim(),
              price,
              comment.trim(),
              place.halal === true ? 1 : 0,
              place.vegetarian === true ? 1 : 0,
              place.vegan === true ? 1 : 0,
              lat,
              lng
            )
            .run();
  
          return jsonResponse(
            {
              success: true,
              id: result.meta.last_row_id
            },
            201,
            corsHeaders
          );
        }
  
  
        // Reject unsupported HTTP methods
        return jsonResponse(
          { error: "Method not allowed." },
          405,
          corsHeaders
        );
  
      } catch (error) {
  
        console.error(error);
  
        return jsonResponse(
          { error: "Database operation failed." },
          500,
          corsHeaders
        );
      }
    }
  };
