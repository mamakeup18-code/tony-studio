const express = require('express');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const cors = require('cors');
const fs = require('fs-extra');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware sécurité & logs
app.use(helmet());
app.use(morgan('combined'));
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// Limiter pour éviter spam (optional - currently disabled)
// const limiter = rateLimit({
//   windowMs: 60 * 1000,
//   max: 5,
//   message: "Trop de requêtes, essayez plus tard."
// });
// app.use('/contact', limiter);

// Route test
app.get('/api', (req, res) => res.json({ message: 'Backend Tony Studio fonctionne !' }));

// ==================== SIMPLE EMAIL ROUTE ====================
app.post('/send-email', async (req, res) => {
  const { senderEmail, subject, message } = req.body;

  if (!senderEmail || !message) {
    return res.status(400).json({ message: 'Email et message requis.' });
  }

  try {
    // Enregistrer le message
    await fs.ensureFile('./data/messages.json');
    const messages = await fs.readJson('./data/messages.json').catch(() => []);
    
    messages.push({
      email: senderEmail,
      subject: subject || 'Demande de renseignement',
      message: message,
      date: new Date().toISOString()
    });
    
    await fs.writeJson('./data/messages.json', messages, { spaces: 2 });
    
    console.log('✓ Message recorded from:', senderEmail);
    res.status(200).json({ message: 'Message reçu avec succès!' });
  } catch (error) {
    console.error('Erreur:', error);
    res.status(500).json({ message: 'Erreur lors de l\'enregistrement.' });
  }
});

// ==================== CONTACT FORM ROUTE ====================

// Route formulaire contact
app.post('/contact', async (req, res) => {
  const { name, email, phone, organization, eventDetails } = req.body;

  if (!name || !email || !eventDetails) {
    return res.status(400).json({ message: 'Veuillez remplir les champs requis.' });
  }

  const newRequest = { name, email, phone, organization, eventDetails, date: new Date().toISOString() };

  // Enregistrer dans JSON
  try {
    await fs.ensureFile('./data/requests.json');
    const data = await fs.readJson('./data/requests.json').catch(() => []);
    data.push(newRequest);
    await fs.writeJson('./data/requests.json', data, { spaces: 2 });
    console.log('✓ Contact request saved from:', name);
  } catch (err) {
    console.error('Erreur stockage JSON:', err);
  }

  // Respond immediately
  res.status(200).json({ message: 'Votre demande a été envoyée avec succès !' });

  // Envoyer mail en arrière-plan (non-blocking)
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const mailOptions = {
      from: `"Tony Studio" <${process.env.SMTP_USER}>`,
      to: process.env.CONTACT_RECEIVER,
      subject: `Nouvelle demande de couverture événementielle : ${name}`,
      text: `
Nom : ${name}
Organisation : ${organization}
Email : ${email}
Téléphone : ${phone}
Détails de l'événement : ${eventDetails}
      `,
    };

    transporter.sendMail(mailOptions, (err, info) => {
      if (err) console.error('Erreur mail:', err);
      else console.log('✓ Email sent:', info.messageId);
    });
  }
});

// Démarrer serveur
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));