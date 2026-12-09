const router = require('express').Router();
const c = require('../controllers/orderGroupController');

router.route('/').get(c.list).post(c.create);
router.route('/:id').get(c.get).put(c.update).delete(c.remove);
router.post('/:id/orders', c.addOrder);

module.exports = router;
