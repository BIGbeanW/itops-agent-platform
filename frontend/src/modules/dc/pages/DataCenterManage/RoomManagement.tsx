import { Button, Modal, Form, Input, Select, Tag, Space, Popconfirm, Table, InputNumber } from 'antd';
import { Edit, Trash2, Search } from 'lucide-react';
import { rackRowsOf } from '../../roomLayout';
import { readOverride } from '../../../settings/thresholdValues';
import type useDataCenter from './useDataCenter';
import type { Room } from './types';

type DC = ReturnType<typeof useDataCenter>;

interface Props {
  dc: DC;
}

export default function RoomManagement({ dc }: Props) {
  const filteredRooms = dc.rooms.filter((r: Room) =>
    !dc.roomSearch ||
    r.name?.toLowerCase().includes(dc.roomSearch.toLowerCase()) ||
    r.label?.toLowerCase().includes(dc.roomSearch.toLowerCase())
  );

  const roomColumns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '标签', dataIndex: 'label', key: 'label', render: (v: string) => <Tag>{v}</Tag> },
    { title: '尺寸', key: 'size', render: (_: unknown, r: Room) => `${r.width_m || 20}m × ${r.depth_m || 15}m` },
    { title: '排序', dataIndex: 'sort_order', key: 'sort_order' },
    {
      title: '排列', key: 'rows', render: (_: unknown, r: Room) => {
        const rows = rackRowsOf(r.layout_config);
        return rows ? `${rows} 排` : '自动';
      },
    },
    {
      title: '操作', key: 'action', render: (_: unknown, rec: Room) => (
        <Space>
          <Button type="link" size="small" icon={<Edit size={14} />}
            onClick={() => {
              dc.setEditingRoom(rec);
              const climate = readOverride(rec.alert_thresholds);
              dc.roomForm.setFieldsValue({
                ...rec,
                rack_rows: rackRowsOf(rec.layout_config),
                temp_min: climate.tempMin ?? null,
                temp_max: climate.tempMax ?? null,
                humidity_min: climate.humidityMin ?? null,
                humidity_max: climate.humidityMax ?? null,
              });
              dc.setRoomModalOpen(true);
            }}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => dc.deleteRoom(rec.id)}>
            <Button type="link" size="small" danger icon={<Trash2 size={14} />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <>
      <div>
        <Input
          prefix={<Search size={14} className="text-text-tertiary" />}
          placeholder="搜索机房名称/标签..."
          className="mb-4 max-w-xs"
          value={dc.roomSearch}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => dc.setRoomSearch(e.target.value)}
          allowClear
        />
        <Table columns={roomColumns} dataSource={filteredRooms.map((r: Room) => ({ ...r, key: r.id }))} loading={dc.loading} pagination={false} />
      </div>

      <Modal
        title={dc.editingRoom ? '编辑机房' : '添加机房'}
        open={dc.roomModalOpen}
        onOk={dc.saveRoom}
        onCancel={() => { dc.setRoomModalOpen(false); dc.setEditingRoom(null); dc.roomForm.resetFields(); }}
        okText="保存"
        cancelText="取消"
      >
        <Form form={dc.roomForm} layout="vertical" size="small">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入机房名称' }]}>
            <Input placeholder="如：A栋-2层" />
          </Form.Item>
          <Form.Item name="label" label="标签">
            <Input placeholder="可选别名" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="可选描述信息" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="width_m" label="宽度(m)"><InputNumber min={1} step={1} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="depth_m" label="深度(m)"><InputNumber min={1} step={1} style={{ width: '100%' }} /></Form.Item>
          </div>
          <Form.Item name="sort_order" label="排序">
            <InputNumber min={0} step={1} style={{ width: 160 }} placeholder="数字越小越靠前" />
          </Form.Item>
          <Form.Item label="温湿度阈值" extra="留空跟随系统设置。只在收到实际温湿度时判断">
            <div className="grid grid-cols-2 gap-3">
              <Form.Item name="temp_min" noStyle><InputNumber style={{ width: '100%' }} placeholder="温度下限" /></Form.Item>
              <Form.Item name="temp_max" noStyle><InputNumber style={{ width: '100%' }} placeholder="温度上限" /></Form.Item>
              <Form.Item name="humidity_min" noStyle><InputNumber style={{ width: '100%' }} placeholder="湿度下限" /></Form.Item>
              <Form.Item name="humidity_max" noStyle><InputNumber style={{ width: '100%' }} placeholder="湿度上限" /></Form.Item>
            </div>
          </Form.Item>
          <Form.Item name="rack_rows" label="排列规则" extra="数字孪生里该机房的机柜排数。不选则自动，机柜较多时为三排">
            <Select allowClear placeholder="自动（三排）" style={{ width: 200 }}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <Select.Option key={n} value={n}>{n} 排</Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}