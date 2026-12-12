const Service = require('../models/Service');
const { notFound } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');
const { toEngineServices } = require('../utils/engineAdapters');
const { allInTeam } = require('../utils/teamScope');
const { affectedServices } = require('../engine/impact');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const services = await Service.find({ ownerTeamId: req.user.teamId }).skip(skip).limit(limit);
  res.json(services);
}

async function getById(req, res, next) {
  const service = await Service.findOne({ _id: req.params.id, ownerTeamId: req.user.teamId });
  if (!service) return next(notFound('Service not found'));
  res.json(service);
}

async function impact(req, res, next) {
  const services = await Service.find({ ownerTeamId: req.user.teamId }).select('name dependsOn');
  const namesById = new Map(services.map((s) => [s._id.toString(), s.name]));
  if (!namesById.has(req.params.id)) return next(notFound('Service not found'));

  const affected = affectedServices(req.params.id, toEngineServices(services));
  res.json(affected.map((id) => ({ _id: id, name: namesById.get(id) })));
}

async function create(req, res, next) {
  if (!(await allInTeam(Service, req.body.dependsOn, req.user.teamId, 'ownerTeamId'))) {
    return next(notFound('Dependency not found'));
  }
  const service = await Service.create(req.body);
  res.status(201).json(service);
}

async function update(req, res, next) {
  const service = await Service.findOne({ _id: req.params.id, ownerTeamId: req.user.teamId });
  if (!service) return next(notFound('Service not found'));
  if (!(await allInTeam(Service, req.body.dependsOn, req.user.teamId, 'ownerTeamId'))) {
    return next(notFound('Dependency not found'));
  }
  service.set(req.body);
  await service.save();
  res.json(service);
}

async function remove(req, res, next) {
  const service = await Service.findOneAndDelete({ _id: req.params.id, ownerTeamId: req.user.teamId });
  if (!service) return next(notFound('Service not found'));
  res.status(204).end();
}

module.exports = { list, getById, impact, create, update, remove };
