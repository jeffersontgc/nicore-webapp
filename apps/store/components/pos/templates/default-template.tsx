"use client";

import CartPanel from "@/components/pos/cart-panel";
import CatalogGrid from "@/components/pos/catalog-grid";
import type { PosLayoutProps } from "@/components/pos/templates/types";

/**
 * La de siempre: rejilla a la izquierda, carrito a la derecha.
 *
 * Es la que tenía el producto antes de que hubiera plantillas, y sigue siendo
 * la buena por defecto: el retrato de cada producto vale más que su nombre
 * cuando el cajero todavía no se sabe el catálogo, y el carrito fijo a la
 * derecha deja ver el total sin cambiar de sitio.
 *
 * Se queda corta cuando el catálogo pasa de un par de cientos de referencias:
 * ahí la rejilla obliga a desplazar y conviene la lista.
 */
const DefaultTemplate = (pos: PosLayoutProps) => (
  <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_372px]">
    <CatalogGrid
      items={pos.items}
      inCart={pos.inCart}
      allowsNegativeStock={pos.allowsNegativeStock}
      categories={pos.categories}
      categoryUuid={pos.categoryUuid}
      onCategory={pos.onCategory}
      search={pos.search}
      onSearch={pos.onSearch}
      onScan={pos.onScan}
      onAdd={pos.onAdd}
      isLoading={pos.isCatalogLoading}
      searchRef={pos.searchRef}
    />

    <CartPanel
      lines={pos.lines}
      allowsNegativeStock={pos.allowsNegativeStock}
      onQuantity={pos.onQuantity}
      onRemove={pos.onRemove}
      customers={pos.customers}
      customerUuid={pos.customerUuid}
      onCustomer={pos.onCustomer}
      discount={pos.discount}
      note={pos.note}
      total={pos.total}
      taxTotal={pos.taxTotal}
      discountTotal={pos.discountTotal}
      isTotalPending={pos.isTotalPending}
      isTotalCalculating={pos.isTotalCalculating}
      totalError={pos.totalError}
      onRetryTotal={pos.onRetryTotal}
      parkedCount={pos.parkedCount}
      onPark={pos.onPark}
      onViewParked={pos.onViewParked}
      onDiscount={pos.onDiscount}
      onNote={pos.onNote}
      onCharge={pos.onCharge}
      onClear={pos.onClear}
      isBusy={pos.isBusy}
    />
  </div>
);

export default DefaultTemplate;
