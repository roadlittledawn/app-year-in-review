import { GeoPlacesClient, ReverseGeocodeCommand, type Address } from "@aws-sdk/client-geo-places";
import { awsConfig } from "@/lib/env";

/** "Portland, Oregon" at home, "Lisbon, Portugal" abroad. Never a street or business. */
export function placeName(address: Address | undefined): string | null {
  const town = address?.Locality ?? address?.SubRegion?.Name;
  const area = address?.Country?.Code2 === "US" ? address.Region?.Name : address?.Country?.Name;
  return [...new Set([town, area].filter(Boolean))].join(", ") || null;
}

let client: GeoPlacesClient | undefined;

export async function findPlace(lat: number, lng: number): Promise<string | null> {
  try {
    client ??= new GeoPlacesClient(awsConfig());
    const result = await client.send(
      new ReverseGeocodeCommand({
        QueryPosition: [lng, lat],
        MaxResults: 1,
        Language: "en",
        IntendedUse: "Storage", // Required because the name is saved.
      }),
      { abortSignal: AbortSignal.timeout(4000) },
    );
    return placeName(result.ResultItems?.[0]?.Address);
  } catch (error) {
    // A photo without a place name is better than a failed upload.
    console.error("Place lookup failed:", error instanceof Error ? error.name : "unknown error");
    return null;
  }
}
