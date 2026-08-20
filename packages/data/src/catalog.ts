import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type ProductStatus = "ACTIVE" | "INACTIVE" | "ARCHIVED";
export type ProductType = "PRODUCT" | "SERVICE";

/** Una fila de la tabla del catálogo, con sus agregaciones ya resueltas. */
export interface CatalogProduct {
  uuid: string;
  name: string;
  status: ProductStatus;
  productType: ProductType;
  categoryUuid: string | null;
  categoryName: string | null;
  brandName: string | null;
  variantCount: number;
  /** Solo cuando el producto tiene una sola variante. */
  sku: string | null;
  minPrice: number;
  maxPrice: number;
  stock: number;
  barcodeCount: number;
  createdAt: string;
}

export interface CatalogPage {
  data: CatalogProduct[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
}

export interface Barcode {
  uuid: string;
  barcode: string;
  label: string | null;
  isPrimary: boolean;
}

export interface Variant {
  uuid: string;
  sku: string;
  name: string | null;
  basePrice: number;
  costPrice: number;
  status: ProductStatus;
  isDefault: boolean;
  unit: { uuid: string; name: string; abbreviation: string | null } | null;
  barcodes: Barcode[];
}

export interface ProductDetail {
  uuid: string;
  name: string;
  description: string | null;
  status: ProductStatus;
  productType: ProductType;
  hasVariants: boolean;
  category: { uuid: string; name: string } | null;
  brand: { uuid: string; name: string } | null;
  variants: Variant[];
  createdAt: string;
}

/** La existencia de una variante en una sucursal. */
export interface VariantStock {
  variantUuid: string;
  branchUuid: string;
  branchName: string;
  quantity: number;
  reservedQuantity: number;
}

export interface CatalogCategory {
  uuid: string;
  name: string;
  code: string | null;
  isActive: boolean;
}

export interface CatalogUnit {
  uuid: string;
  name: string;
  code: string;
  abbreviation: string | null;
  decimalAllowed: boolean;
}

export interface CatalogBrand {
  uuid: string;
  name: string;
}

export interface CatalogTax {
  uuid: string;
  name: string;
  code: string;
  rate: number;
  isInclusive: boolean;
  isActive: boolean;
}

/** Lo que la pantalla de alta manda por cada variante. */
export interface VariantInput {
  sku?: string;
  name?: string;
  basePrice: number;
  costPrice?: number;
  unitUuid?: string;
  taxUuids?: string[];
  barcodes?: Array<{ barcode: string; label?: string }>;
  openingStock?: number;
}

export interface CreateProductInput {
  storeUuid: string;
  branchUuid?: string;
  name: string;
  description?: string;
  categoryUuid?: string;
  brandUuid?: string;
  productType?: ProductType;
  variants: VariantInput[];
}

// ─── Transporte ──────────────────────────────────────────────────────────────

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const request = async <T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> => {
  const token = getAccessToken();
  if (!token) throw new Error("Sin sesión");

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = (await response.json()) as GraphQLResponse<T>;
  // Los errores del backend nombran el producto en conflicto —"El código
  // 7501 ya está en Gaseosa 600ml"—, que es justo lo que hace falta para
  // resolverlo. Se muestran tal cual.
  if (json.errors?.length) throw new Error(json.errors[0].message);
  if (!json.data) throw new Error("El servidor no devolvió una respuesta.");
  return json.data;
};

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

interface Success {
  status: string;
  uuid: string | null;
  message: string | null;
}

const SUCCESS = "status uuid message";

// ─── Lectura ─────────────────────────────────────────────────────────────────

export const fetchCatalogProducts = (filters: {
  storeUuid: string;
  branchUuid?: string;
  search?: string;
  categoryUuid?: string;
  status?: ProductStatus;
  lowStock?: boolean;
  page?: number;
  take?: number;
}): Promise<CatalogPage> =>
  request<{ catalogProducts: CatalogPage }>(
    `query CatalogProducts(
      $storeUuid: String!, $branchUuid: String, $search: String,
      $categoryUuid: String, $status: ProductStatus, $lowStock: Boolean,
      $page: Int, $take: Int
    ) {
      catalogProducts(
        storeUuid: $storeUuid, branchUuid: $branchUuid, search: $search,
        categoryUuid: $categoryUuid, status: $status, lowStock: $lowStock,
        page: $page, take: $take
      ) {
        total currentPage lastPage
        data {
          uuid name status productType
          categoryUuid categoryName brandName
          variantCount sku minPrice maxPrice stock barcodeCount createdAt
        }
      }
    }`,
    // `lowStock` no pasa por el limpiador: `false` es un filtro legítimo y el
    // limpiador quita los vacíos, no los falsos.
    {
      ...clean({ ...filters, lowStock: undefined }),
      ...(filters.lowStock !== undefined && { lowStock: filters.lowStock }),
    },
  ).then((d) => d.catalogProducts);

export const fetchProduct = (uuid: string): Promise<ProductDetail> =>
  request<{ product: ProductDetail }>(
    `query CatalogProduct($uuid: String!) {
      product(uuid: $uuid) {
        uuid name description status productType hasVariants createdAt
        category { uuid name }
        brand { uuid name }
        variants {
          uuid sku name basePrice costPrice status isDefault
          unit { uuid name abbreviation }
          barcodes { uuid barcode label isPrimary }
        }
      }
    }`,
    { uuid },
  ).then((d) => d.product);

export const fetchVariantStock = (
  storeUuid: string,
  productUuid: string,
): Promise<VariantStock[]> =>
  request<{ variantStock: VariantStock[] }>(
    `query VariantStock($storeUuid: String!, $productUuid: String!) {
      variantStock(storeUuid: $storeUuid, productUuid: $productUuid) {
        variantUuid branchUuid branchName quantity reservedQuantity
      }
    }`,
    { storeUuid, productUuid },
  ).then((d) => d.variantStock);

export const fetchCatalogCategories = (
  storeUuid: string,
): Promise<CatalogCategory[]> =>
  request<{ categories: CatalogCategory[] }>(
    `query CatalogCategories($storeUuid: String!) {
      categories(storeUuid: $storeUuid) { uuid name code isActive }
    }`,
    { storeUuid },
  ).then((d) => d.categories);

export const fetchUnits = (storeUuid: string): Promise<CatalogUnit[]> =>
  request<{ units: CatalogUnit[] }>(
    `query CatalogUnits($storeUuid: String!) {
      units(storeUuid: $storeUuid) { uuid name code abbreviation decimalAllowed }
    }`,
    { storeUuid },
  ).then((d) => d.units);

export const fetchBrands = (storeUuid: string): Promise<CatalogBrand[]> =>
  request<{ brands: CatalogBrand[] }>(
    `query CatalogBrands($storeUuid: String!) {
      brands(storeUuid: $storeUuid) { uuid name }
    }`,
    { storeUuid },
  ).then((d) => d.brands);

export const fetchTaxes = (storeUuid: string): Promise<CatalogTax[]> =>
  request<{ taxes: CatalogTax[] }>(
    `query CatalogTaxes($storeUuid: String!) {
      taxes(storeUuid: $storeUuid) { uuid name code rate isInclusive isActive }
    }`,
    { storeUuid },
  ).then((d) => d.taxes.filter((t) => t.isActive));

// ─── Escritura ───────────────────────────────────────────────────────────────

export const createProduct = (input: CreateProductInput): Promise<Success> =>
  request<{ createProduct: Success }>(
    `mutation CreateProduct($input: CreateProductInput!) {
      createProduct(input: $input) { ${SUCCESS} }
    }`,
    { input: cleanProductInput(input) },
  ).then((d) => d.createProduct);

export const updateProduct = (input: {
  storeUuid: string;
  uuid: string;
  name?: string;
  description?: string;
  categoryUuid?: string;
  brandUuid?: string;
  status?: ProductStatus;
}): Promise<Success> =>
  request<{ updateProduct: Success }>(
    `mutation UpdateProduct($input: UpdateProductInput!) {
      updateProduct(input: $input) { ${SUCCESS} }
    }`,
    // Aquí `clean` no sirve: la cadena vacía significa "quitar la categoría", y
    // quitarla del envío la dejaría como está. Solo se descarta `undefined`.
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.updateProduct);

export const createVariant = (
  input: VariantInput & {
    storeUuid: string;
    productUuid: string;
    branchUuid?: string;
  },
): Promise<Success> =>
  request<{ createProductVariant: Success }>(
    `mutation CreateProductVariant($input: CreateProductVariantInput!) {
      createProductVariant(input: $input) { ${SUCCESS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createProductVariant);

export const updateVariant = (input: {
  storeUuid: string;
  uuid: string;
  sku?: string;
  name?: string;
  basePrice?: number;
  costPrice?: number;
  priceReason?: string;
  unitUuid?: string;
  taxUuids?: string[];
  status?: ProductStatus;
  isDefault?: boolean;
}): Promise<Success> =>
  request<{ updateProductVariant: Success }>(
    `mutation UpdateProductVariant($input: UpdateProductVariantInput!) {
      updateProductVariant(input: $input) { ${SUCCESS} }
    }`,
    {
      input: Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      ),
    },
  ).then((d) => d.updateProductVariant);

export const addBarcode = (input: {
  storeUuid: string;
  variantUuid: string;
  barcode: string;
  label?: string;
  isPrimary?: boolean;
}): Promise<Success> =>
  request<{ addProductBarcode: Success }>(
    `mutation AddProductBarcode($input: AddBarcodeInput!) {
      addProductBarcode(input: $input) { ${SUCCESS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.addProductBarcode);

export const removeBarcode = (
  storeUuid: string,
  uuid: string,
): Promise<Success> =>
  request<{ removeProductBarcode: Success }>(
    `mutation RemoveProductBarcode($storeUuid: String!, $uuid: String!) {
      removeProductBarcode(storeUuid: $storeUuid, uuid: $uuid) { ${SUCCESS} }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.removeProductBarcode);

export const setPrimaryBarcode = (
  storeUuid: string,
  uuid: string,
): Promise<Success> =>
  request<{ setPrimaryBarcode: Success }>(
    `mutation SetPrimaryBarcode($storeUuid: String!, $uuid: String!) {
      setPrimaryBarcode(storeUuid: $storeUuid, uuid: $uuid) { ${SUCCESS} }
    }`,
    { storeUuid, uuid },
  ).then((d) => d.setPrimaryBarcode);

export const createCategory = (input: {
  storeUuid: string;
  name: string;
  code?: string;
}): Promise<Success> =>
  request<{ createCategory: Success }>(
    `mutation CreateCategory($input: CreateCategoryInput!) {
      createCategory(input: $input) { ${SUCCESS} }
    }`,
    { input: clean(input) },
  ).then((d) => d.createCategory);

export const createUnit = (input: {
  storeUuid: string;
  name: string;
  code: string;
  abbreviation?: string;
  decimalAllowed?: boolean;
}): Promise<Success> =>
  request<{ createUnit: Success }>(
    `mutation CreateUnit($input: CreateUnitInput!) {
      createUnit(input: $input) { ${SUCCESS} }
    }`,
    {
      input: {
        ...clean({ ...input, decimalAllowed: undefined }),
        ...(input.decimalAllowed !== undefined && {
          decimalAllowed: input.decimalAllowed,
        }),
      },
    },
  ).then((d) => d.createUnit);

/**
 * Limpia el alta de producto sin tocar las variantes.
 *
 * El limpiador general recorre un solo nivel; aplicarlo al arreglo de variantes
 * lo dejaría intacto y mandaría `sku: ""`, que el backend valida como formato y
 * rechaza. Cada variante se limpia por separado.
 */
const cleanProductInput = (
  input: CreateProductInput,
): Record<string, unknown> => ({
  ...clean({ ...input, variants: undefined }),
  variants: input.variants.map((variant) => ({
    ...clean({ ...variant, barcodes: undefined, taxUuids: undefined }),
    ...(variant.taxUuids?.length && { taxUuids: variant.taxUuids }),
    ...(variant.barcodes?.length && {
      barcodes: variant.barcodes.map((code) => clean(code)),
    }),
  })),
});
