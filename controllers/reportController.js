const PDFDocument = require('pdfkit');
const nodemailer = require('nodemailer');
const Project = require('../models/Project');
const Expense = require('../models/Expense');

exports.sendReport = async (req, res) => {
    try {
        const { projectId, email } = req.body;
        const userId = req.user.id;

        const project = await Project.findOne({ _id: projectId, userId });
        if (!project) return res.status(404).json({ message: 'Project not found' });

        const expenses = await Expense.find({ projectId, userId }).sort({ date: 1 });
        const totalExpenses = expenses.reduce((acc, exp) => acc + exp.amount, 0);

        // Create a PDF document into memory
        const doc = new PDFDocument();
        let buffers = [];
        doc.on('data', buffers.push.bind(buffers));

        // Once done writing
        doc.on('end', async () => {
            let pdfData = Buffer.concat(buffers);

            // Setup NodeMailer
            // To really send emails, valid credentials are needed. Using Ethereal or logging for MCA demo fallback.
            // We'll use a standard transporter but we instruct user to update it.
            let transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            });

            try {
                await transporter.sendMail({
                    from: '"ContractIQ Reports" <no-reply@contractiq.com>',
                    to: email,
                    subject: `Expense Report for Project: ${project.name}`,
                    text: `Please find attached the expense report for project ${project.name}. Total Expenses: ${totalExpenses}`,
                    attachments: [
                        {
                            filename: `${project.name.replace(/\s+/g, '_')}_Report.pdf`,
                            content: pdfData
                        }
                    ]
                });
                res.json({ message: 'Report sent successfully' });
            } catch (mailErr) {
                console.error('Mail error, it might be due to dummy credentials:', mailErr);
                res.status(500).json({ message: 'Error sending email. Please check NodeMailer credentials in .env.' });
            }
        });

        // Write PDF Content
        doc.fontSize(20).text('Project Expense Report', { align: 'center' }).moveDown();
        doc.fontSize(14).text(`Project Name: ${project.name}`);
        doc.text(`Location: ${project.location}`);
        doc.text(`Contract Amount: $${project.contractAmount}`);
        doc.text(`Total Expenses: $${totalExpenses}`);
        const profit = project.contractAmount - totalExpenses;
        doc.text(`Profit/Loss: $${profit} (${profit >= 0 ? 'Profit' : 'Loss'})`).moveDown();

        doc.fontSize(16).text('Expenses Breakdown:').moveDown(0.5);

        // Simple table approach
        let y = doc.y;
        doc.fontSize(12).text('Date', 50, y);
        doc.text('Category', 150, y);
        doc.text('Amount', 300, y);
        doc.text('Notes', 400, y);
        doc.moveTo(50, y + 15).lineTo(550, y + 15).stroke();

        let currentY = y + 25;
        expenses.forEach(exp => {
            if (currentY > 700) {
                doc.addPage();
                currentY = 50;
            }
            doc.text(new Date(exp.date).toLocaleDateString(), 50, currentY);
            doc.text(exp.category, 150, currentY);
            doc.text(`$${exp.amount}`, 300, currentY);
            doc.text(exp.notes || '-', 400, currentY);
            currentY += 20;
        });

        doc.end();

    } catch (err) {
        res.status(500).json({ message: 'Server error', err: err.message });
    }
};
