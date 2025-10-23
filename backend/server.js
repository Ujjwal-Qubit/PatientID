// server.js
const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017';
const client = new MongoClient(mongoUri);
let db;

client.connect().then(() => {
  db = client.db('faceApp');
  console.log('✅ MongoDB connected');
});

function euclideanDistance(d1, d2) {
  return Math.sqrt(d1.reduce((sum, val, i) => sum + Math.pow(val - d2[i], 2), 0));
}

// POST /face/recognition => returns matched or new faceId
// POST /face/recognition => returns matched or new faceId
app.post('/face/recognition', async (req, res) => {
  const { descriptor } = req.body;
  const THRESHOLD = 0.53;

  if (!descriptor || !Array.isArray(descriptor)) {
    return res.status(400).json({ error: 'Invalid descriptor' });
  }

  const knownFaces = await db.collection('faces').find().toArray();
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
    const customer = await db.collection('customers').findOne({ faceId: matched.faceId });
    const isKnown = !!customer;

    console.log(`✅ Matched with: ${matched.faceId}, isKnown: ${isKnown}`);
    res.json({ faceId: matched.faceId, isKnown });
  } else {
    const faceId = `face_${Math.random().toString(36).substring(2, 10)}`;
    await db.collection('faces').insertOne({ faceId, descriptor, createdAt: new Date() });
    console.log('🆕 New face saved with ID:', faceId);
    res.json({ faceId, isKnown: false });
  }
}); // <-- THIS was missing


// POST /customer => Save form data
app.post('/customer', async (req, res) => {
  const { faceId, formData } = req.body;
  const customerId = `cust_${Math.random().toString(36).substring(2, 10)}`;
  await db.collection('customers').insertOne({ customerId, faceId, ...formData });
  res.json({ customerId });
});

// GET /customer/by-faceid/:faceId => Fetch saved customer
app.get('/customer/by-faceid/:faceId', async (req, res) => {
  const customer = await db.collection('customers').findOne({ faceId: req.params.faceId });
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
    const deleteCustomer = await db.collection('customers').deleteOne({ faceId });
    const deleteFace = await db.collection('faces').deleteOne({ faceId });

    if (deleteCustomer.deletedCount === 0 && deleteFace.deletedCount === 0) {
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
