import DevicesView from "@/components/settings/devices-view";

/**
 * Los aparatos del mostrador.
 *
 * Emparejar de verdad lo hace el proceso nativo; esta pantalla funciona en los
 * dos sitios y lo dice. Ver `lib/device-bridge.ts`.
 */
const Page = () => <DevicesView />;

export default Page;
