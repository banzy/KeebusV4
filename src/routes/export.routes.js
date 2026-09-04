const express = require('express');
const xlsx = require('node-xlsx').default;

const router = express.Router();

// POST /xls
router.post('/xls', (req, res) => {
  const objs = req.body;
  if (!Array.isArray(objs)) {
    return res.status(400).send('Expected array of cell objects');
  }

  // Determine grid dimensions
  let maxRow = 0;
  let maxCol = 0;
  objs.forEach((obj) => {
    if (Array.isArray(obj.c)) {
      if (obj.c[0] > maxRow) maxRow = obj.c[0];
      if (obj.c[1] > maxCol) maxCol = obj.c[1];
    }
  });

  const grid = Array.from({ length: maxRow + 1 }, () => Array(maxCol + 1).fill(''));
  objs.forEach((obj) => {
    if (Array.isArray(obj.c) && obj.c[0] !== undefined && obj.c[1] !== undefined) {
      grid[obj.c[0]][obj.c[1]] = obj.n !== undefined ? obj.n : '';
    }
  });

  const buffer = xlsx.build([{ name: 'Sheet 1', data: grid }]);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=ExcelFile.xlsx');
  return res.send(buffer);
});

module.exports = router;
