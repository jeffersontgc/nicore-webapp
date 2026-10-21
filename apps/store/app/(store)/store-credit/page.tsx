import type { Metadata } from "next";

import CollectionsView from "@/components/store-credit/collections-view";

export const metadata: Metadata = { title: "Fiado · Nicore" };

const FiadoPage = () => {
  return <CollectionsView />;
};

export default FiadoPage;
