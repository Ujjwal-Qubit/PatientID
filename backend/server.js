// server.js
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// In-memory storage (data persists during runtime, forgotten on server restart)
const faces = new Map();      // { faceId: { faceId, descriptor, createdAt } }
const customers = new Map();  // { customerId: { customerId, faceId, ...formData } }

console.log('✅ In-memory storage initialized');

function euclideanDistance(d1, d2) {
  return Math.sqrt(d1.reduce((sum, val, i) => sum + Math.pow(val - d2[i], 2), 0));
}

// POST /face/recognition => returns matched or new faceId
app.post('/face/recognition', async (req, res) => {
  const { descriptor } = req.body;
  const THRESHOLD = 0.53;

  if (!descriptor || !Array.isArray(descriptor)) {
    return res.status(400).json({ error: 'Invalid descriptor' });
  }

  const knownFaces = Array.from(faces.values());
  let matched = null;

  for (const face of knownFaces) {
    if (!face.descriptor) continue;

    const distance = euclideanDistance(descriptor, face.descriptor);
    console.log(`📏 Distance from ${face.faceId}:`, distance);

    if (distance < THRESHOLD) {
      matched = face;
      break;
    }
  }

  if (matched) {
    // Find customer with this faceId
    let customer = null;
    for (const cust of customers.values()) {
      if (cust.faceId === matched.faceId) {
        customer = cust;
        break;
      }
    }
    const isKnown = !!customer;

    console.log(`✅ Matched with: ${matched.faceId}, isKnown: ${isKnown}`);
    res.json({ faceId: matched.faceId, isKnown });
  } else {
    const faceId = `face_${Math.random().toString(36).substring(2, 10)}`;
    faces.set(faceId, { faceId, descriptor, createdAt: new Date() });
    console.log('🆕 New face saved with ID:', faceId);
    res.json({ faceId, isKnown: false });
  }
});


// POST /customer => Save form data
app.post('/customer', async (req, res) => {
  const { faceId, formData } = req.body;
  const customerId = `cust_${Math.random().toString(36).substring(2, 10)}`;
  customers.set(customerId, { customerId, faceId, ...formData });
  res.json({ customerId });
});

// GET /customer/by-faceid/:faceId => Fetch saved customer
app.get('/customer/by-faceid/:faceId', async (req, res) => {
  const faceId = req.params.faceId;
  let customer = null;
  for (const cust of customers.values()) {
    if (cust.faceId === faceId) {
      customer = cust;
      break;
    }
  }
  if (!customer) return res.status(404).json({ error: 'Customer not found' });
  res.json(customer);
});

const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.send('Backend is up');
});

// DELETE /customer/by-faceid/:faceId => Delete customer data by faceId
app.delete('/customer/by-faceid/:faceId', async (req, res) => {
  const faceId = req.params.faceId;

  try {
    // Delete face
    let deletedFace = false;
    if (faces.has(faceId)) {
      faces.delete(faceId);
      deletedFace = true;
    }

    // Delete customer(s) with this faceId
    let deletedCustomer = false;
    for (const [customerId, cust] of customers.entries()) {
      if (cust.faceId === faceId) {
        customers.delete(customerId);
        deletedCustomer = true;
        break;
      }
    }

    if (!deletedFace && !deletedCustomer) {
      return res.status(404).json({ message: 'No records found for deletion' });
    }

    return res.status(200).json({ message: 'Deleted successfully' });
  } catch (err) {
    console.error('❌ Delete Error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
