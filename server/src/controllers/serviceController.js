const Service = require('../models/Service');
const { notFound } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const services = await Service.find().skip(skip).limit(limit);
  res.json(services);
}

async function getById(req, res, next) {
  const service = await Service.findById(req.params.id);
  if (!service) return next(notFound('Service not found'));
  res.json(service);
}

async function create(req, res) {
  const service = await Service.create(req.body);
  res.status(201).json(service);
}

async function update(req, res, next) {
  const service = await Service.findById(req.params.id);
  if (!service) return next(notFound('Service not found'));
  service.set(req.body);
  await service.save();
  res.json(service);
}

async function remove(req, res, next) {
  const service = await Service.findByIdAndDelete(req.params.id);
  if (!service) return next(notFound('Service not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
