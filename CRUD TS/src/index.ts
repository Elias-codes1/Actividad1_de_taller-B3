/*
    Objetivo:

        1. Hacer una app desde consola para una tienda 
        2. Que pueda almacenar datos
        3. Que pueda mostrar datos
        4. Que pueda mostrar datos
        5. Que pueda eliminar datos
        6. Que sea interactivo
        7. Que este en constante ejecucion
*/

// Esto es para que TypeScript no se queje, porque "require" y "process"
// son cosas de Node.js, no de TS puro.
declare var require: (id: string) => any;
declare var process: any;

// readline es el modulo de Node que nos deja leer lo que el usuario
// escribe en la consola (sin esto no podriamos hacer preguntas tipo "Name: ")
const readline = require("readline");

// Traemos los "moldes" (enums) de Producto: las categorias y estados posibles
import { ProductCategory, ProductStatus } from "./models/ProductModel";

// Traemos las funciones que de verdad hacen el trabajo sucio con productos
// (el index.ts solo pregunta cosas, estas funciones son las que crean,
// buscan, editan y borran de a de veras)
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
} from "./services/ProductService";

// Lo mismo pero para clientes
import { ClientType, ClientStatus } from "./models/ClientModels";
import {
  createClient,
  getClients,
  getClientById,
  updateClient,
  deleteClient,
} from "./services/ClientService";

// Aqui se prepara la "interfaz" de consola: le decimos que va a leer
// del teclado (stdin) y va a escribir en la pantalla (stdout)
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Esta funcion es la base de TODO el programa: hace una pregunta en consola
// y se queda esperando a que se escriba y se le de Enter.
// Esta envuelta en una Promise porque readline normalmente trabaja con
// callbacks, y con async/await es mas comodo leer el codigo de arriba a abajo.
function ask(prompt: string): Promise<string> {
  return new Promise<string>((resolve) => {
    rl.question(prompt, (answer: string) => {
      resolve(answer);
    });
  });
}

// Esta funcion te muestra una listita numerada (categorias, estados, etc.)
// para que se elija con un numero en vez de tener que escribir el texto exacto
// y arriesgarse a equivocarse de tipeo.
async function selectOption(label: string, options: string[]): Promise<string> {
  console.log(`\n${label}:`);
  options.forEach((opt, i) => console.log(`  ${i + 1}. ${opt}`));
  const choice = await ask(`Select (1-${options.length}): `);
  const idx = parseInt(choice) - 1;
  // Si el numero que se pone es invalido (fuera de rango), no se rompe el
  // programa, simplemente agarra la primera opcion por default.
  if (idx >= 0 && idx < options.length) return options[idx]!;
  console.log("Invalid selection, using first option.");
  return options[0]!;
}


// ======== MENU DEL PRODUCTO ========

//va preguntando uno por uno los datos de un producto nuevo,
// y al final le pasa todo a createProduct() que es quien realmente
// lo guarda en el arreglo de productos.
async function createProductFlow() {
  console.log("\n---------Create Product---------");
  const name = await ask("Name: ");
  const category = await selectOption("Category", Object.values(ProductCategory));
  const status = await selectOption("Status", Object.values(ProductStatus));
  const priceStr = await ask("Price: ");
  // Si el usuario no pone un numero valido, le ponemos 0 para que no truene
  const price = parseFloat(priceStr) || 0;
  const stockStr = await ask("Stock: ");
  const stock = parseInt(stockStr) || 0;

  const product = createProduct(
    name,
    price,
    stock,
    category as ProductCategory,
    status as ProductStatus
  );
  console.log(`Product #${product.id} created successfully...`);
}

// Pide la lista completa de productos y los va imprimiendo uno por uno
// en una sola linea bonita con toda su info.
async function showAllProducts() {
  console.log("\n--------- All Products ---------");
  const products = getProducts();
  if (products.length === 0) {
    console.log("No products registered...");
    return;
  }
  products.forEach((p) => {
    console.log(
      `#${p.id} | ${p.name || "(no name)"} | $${p.price} | Stock: ${p.stock} | ${p.category} | ${p.status}`
    );
  });
}

// Primero muestra todos los productos para que se vean los IDs disponibles,
// luego pregunta cual quieres editar.
// Truco: si se deja un campo vacio, se queda con el valor que ya tenia
// (por eso el "|| product.name" y los "priceStr ? ... : product.price").
async function editProductFlow() {
  await showAllProducts();
  const idStr = await ask("\nProduct ID to edit: ");
  const id = parseInt(idStr);
  const product = getProductById(id);
  if (!product) {
    console.log("Product not found.");
    return;
  }

  console.log("\nLeave empty to keep current value...");
  const name = (await ask(`Name [${product.name}]: `)) || product.name;
  const category = await selectOption("Category", Object.values(ProductCategory));
  const status = await selectOption("Status", Object.values(ProductStatus));
  const priceStr = await ask(`Price [${product.price}]: `);
  const price = priceStr ? parseFloat(priceStr) : product.price;
  const stockStr = await ask(`Stock [${product.stock}]: `);
  const stock = stockStr ? parseInt(stockStr) : product.stock;

  const updated = updateProduct(id, {
    name,
    category: category as ProductCategory,
    status: status as ProductStatus,
    price,
    stock,
  });
  if (updated) console.log("Product updated successfully...");
}

// Te muestra la lista, pregunta el ID y lo manda a borrar.
// Si el ID no existe, deleteProduct regresa false y avisa.
async function deleteProductFlow() {
  await showAllProducts();
  const idStr = await ask("\nProduct ID to delete: ");
  const id = parseInt(idStr);
  const success = deleteProduct(id);
  console.log(success ? "Product deleted..." : "Product not found...");
}

// A diferencia de showAllProducts, este busca UN solo producto por su ID
// y se imprime todos sus datos por separado, mas detalladito.
async function searchProductFlow() {
  console.log("\n--------- Search Product by ID ---------");
  const idStr = await ask("Enter product ID: ");
  const id = parseInt(idStr);
  const product = getProductById(id);
  if (!product) {
    console.log("Product not found...");
    return;
  }
  console.log(`ID: ${product.id}`);
  console.log(`Name: ${product.name}`);
  console.log(`Price: $${product.price}`);
  console.log(`Stock: ${product.stock}`);
  console.log(`Category: ${product.category}`);
  console.log(`Status: ${product.status}`);
}

/* Este es el menu de productos en si: se queda en un loop ("while running")
mostrando las opciones, y segun el numero que se elija llama a una de las
 funciones de arriba. Solo se sale cuando se elige "6. Back". */
async function productsMenu() {
  let running = true;
  while (running) {
    console.log("\n-------------PRODUCTS MENU-------------");
    console.log("1. Create Product");
    console.log("2. Show All Products");
    console.log("3. Edit Product");
    console.log("4. Delete Product");
    console.log("5. Search Product by ID");
    console.log("6. Back");
    const choice = await ask("Select an option: ");
    switch (choice) {
      case "1": await createProductFlow(); break;
      case "2": await showAllProducts(); break;
      case "3": await editProductFlow(); break;
      case "4": await deleteProductFlow(); break;
      case "5": await searchProductFlow(); break;
      case "6": running = false; break; // aqui se rompe el loop y se regresa  al menu principal
      default: console.log("Invalid option."); break;
    }
  }
}


/* ======== MENU DEL CLIENTE ========
/ Es exactamente el mismo patron que productos, nomas que con
/ los datos de un cliente (nombre, email, telefono, tipo, estado). */

async function createClientFlow() {
  console.log("\n****************Create Client****************");
  const name = await ask("Name: ");
  const email = await ask("Email: ");
  const phone = await ask("Phone: ");
  const type = await selectOption("Type", Object.values(ClientType));
  const status = await selectOption("Status", Object.values(ClientStatus));

  const client = createClient(
    name,
    email,
    phone,
    type as ClientType,
    status as ClientStatus
  );
  console.log(`Client #${client.id} created successfully...`);
}

async function showAllClients() {
  console.log("\n****************All Clients****************");
  const clients = getClients();
  if (clients.length === 0) {
    console.log("No clients registered...");
    return;
  }
  clients.forEach((c) => {
    console.log(
      `#${c.id} | ${c.name || "(no name)"} | ${c.email} | ${c.phone} | ${c.type} | ${c.status}`
    );
  });
}

/* Mismo cosa que en productos: si se deja el campo vacio, se queda con
 el valor anterior del cliente. */
async function editClientFlow() {
  await showAllClients();
  const idStr = await ask("\nClient ID to edit: ");
  const id = parseInt(idStr);
  const client = getClientById(id);
  if (!client) {
    console.log("Client not found...");
    return;
  }

  console.log("\nLeave empty to keep current value...");
  const name = (await ask(`Name [${client.name}]: `)) || client.name;
  const email = (await ask(`Email [${client.email}]: `)) || client.email;
  const phone = (await ask(`Phone [${client.phone}]: `)) || client.phone;
  const type = await selectOption("Type", Object.values(ClientType));
  const status = await selectOption("Status", Object.values(ClientStatus));

  const updated = updateClient(id, {
    name,
    email,
    phone,
    type: type as ClientType,
    status: status as ClientStatus,
  });
  if (updated) console.log("Client updated successfully...");
}

async function deleteClientFlow() {
  await showAllClients();
  const idStr = await ask("\nClient ID to delete: ");
  const id = parseInt(idStr);
  const success = deleteClient(id);
  console.log(success ? "Client deleted..." : "Client not found...");
}

async function searchClientFlow() {
  console.log("\n****************Search Client by ID****************");
  const idStr = await ask("Enter client ID: ");
  const id = parseInt(idStr);
  const client = getClientById(id);
  if (!client) {
    console.log("Client not found...");
    return;
  }
  console.log(`ID: ${client.id}`);
  console.log(`Name: ${client.name}`);
  console.log(`Email: ${client.email}`);
  console.log(`Phone: ${client.phone}`);
  console.log(`Type: ${client.type}`);
  console.log(`Status: ${client.status}`);
}

// Mismo patron de loop que productsMenu, pero para clientes.
async function clientsMenu() {
  let running = true;
  while (running) {
    console.log("\n****************CLIENTS MENU****************");
    console.log("1. Create Client");
    console.log("2. Show All Clients");
    console.log("3. Edit Client");
    console.log("4. Delete Client");
    console.log("5. Search Client by ID");
    console.log("6. Back");
    const choice = await ask("Select an option: ");
    switch (choice) {
      case "1": await createClientFlow(); break;
      case "2": await showAllClients(); break;
      case "3": await editClientFlow(); break;
      case "4": await deleteClientFlow(); break;
      case "5": await searchClientFlow(); break;
      case "6": running = false; break;
      default: console.log("Invalid option..."); break;
    }
  }
}




/* ======== MENU PRINCIPAL ========
 Este es el primer menu que ves al prender el programa.
 Desde aqui te metes al menu de Products o al de Clients,
 y todo esto vive dentro de un while que solo para cuando
 eliges "3. Exit". */
async function main() {
  let running = true;
  while (running) {
    console.log("\n==============Bienvenid@ a nuestro sistema compa=======================================");
    console.log("1. Products");
    console.log("2. Clients");
    console.log("3. Exit");
    const choice = await ask("Select an option: ");
    switch (choice) {
      case "1": await productsMenu(); break;
      case "2": await clientsMenu(); break;
      case "3": running = false; break; // aqui se rompe el while y el programa termina
      default: console.log("Invalid option..."); break;
    }
  }
  /* Cerramos la interfaz de lectura de consola, si no, el programa
   se queda "colgado" esperando mas input aunque ya no haya menu. !espero me emtienda profe!😊 */
  rl.close();
  console.log("Thank you for using the sales system. see you later alligator!");
}

/* Aqui arranca todo. Si algo truena dentro de main(), lo cachamos aqui
 con .catch() para que no se vea un error feo sin explicacion,
 y de paso cerramos la consola igual para que no se quede pegada. */
main().catch((err) => {
  console.error(err);
  rl.close();
});