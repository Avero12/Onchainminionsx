import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Step 1: Mark all pending as ineligible first
    const { error: resetError } = await supabase
      .from("whitelist_applications")
      .update({ status: "ineligible" })
      .eq("status", "pending");

    if (resetError) {
      throw new Error(`Reset failed: ${resetError.message}`);
    }

    // Step 2: Get all ineligible wallet IDs
    const { data: allWallets, error: fetchError } = await supabase
      .from("whitelist_applications")
      .select("id")
      .eq("status", "ineligible");

    if (fetchError) {
      throw new Error(`Fetch failed: ${fetchError.message}`);
    }

    if (!allWallets || allWallets.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No applications to process", eligible: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Step 3: Shuffle and pick 300 random winners
    const shuffled = allWallets.sort(() => Math.random() - 0.5);
    const winners = shuffled.slice(0, 300);
    const winnerIds = winners.map((w) => w.id);

    // Step 4: Mark winners as eligible
    const { error: updateError } = await supabase
      .from("whitelist_applications")
      .update({ status: "eligible" })
      .in("id", winnerIds);

    if (updateError) {
      throw new Error(`Update failed: ${updateError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        total_applications: allWallets.length,
        eligible: winnerIds.length,
        ineligible: allWallets.length - winnerIds.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in select-eligible:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
