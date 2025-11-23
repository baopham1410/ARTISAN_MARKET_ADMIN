import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Button, Space, Tag, Spin, message, Modal, Select, Steps } from 'antd';
import { InboxOutlined, EyeOutlined, CheckCircleOutlined, SyncOutlined, ClockCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { collection, onSnapshot, query, Firestore, DocumentData, doc, updateDoc, QuerySnapshot, DocumentSnapshot, Timestamp } from 'firebase/firestore'; 

// Import Context để lấy db
import { useFirebase } from '../context/FirebaseContext'; 

const { Title, Text } = Typography;
const { Option } = Select;
// === ĐÃ LOẠI BỎ: const { Step } = Steps; (Sử dụng trực tiếp <Steps.Step>) ===

// --- 1. ĐỊNH NGHĨA TYPES ---

// Định nghĩa cấu trúc Item trong đơn hàng
interface OrderItem {
    id: string;
    image: string;
    name: string;
    price: number;
    quantity: number;
    note?: string;
}

// Định nghĩa cấu trúc Đơn hàng
interface Order {
    id: string;
    customerName: string;
    userId: string;
    phone: string;
    address: string;
    totalPrice: number;
    status: 'pending' | 'shipped' | 'delivered' | 'cancelled';
    paymentMethod: 'cod' | 'paid';
    isPaid: boolean;
    date: Timestamp; // Hoặc dùng createdAt
    items: OrderItem[];
}

// Map trạng thái đơn hàng sang màu sắc Ant Design
const statusColorMap = {
    pending: 'orange',
    shipped: 'blue',
    delivered: 'green',
    cancelled: 'red',
};

// Map phương thức thanh toán
const paymentMethodMap = {
    cod: 'Thanh toán khi nhận hàng (COD)',
    paid: 'Đã thanh toán Online',
};

// --- 2. COMPONENT MODAL CHI TIẾT & CẬP NHẬT ĐƠN HÀNG ---

interface OrderDetailModalProps {
    order: Order | null;
    onClose: () => void;
    onUpdateStatus: (orderId: string, newStatus: Order['status']) => Promise<void>;
}

const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ order, onClose, onUpdateStatus }) => {
    const [newStatus, setNewStatus] = useState<Order['status']>(order?.status || 'pending');
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        if (order) {
            setNewStatus(order.status);
        }
    }, [order]);

    const handleUpdate = async () => {
        if (!order || newStatus === order.status) {
            message.info('Trạng thái không thay đổi.');
            return;
        }
        
        // Ngăn chặn chuyển trạng thái khi đơn hàng đã hoàn tất hoặc bị hủy (trừ khi là admin có quyền cao)
        if ((order.status === 'delivered' || order.status === 'cancelled') && newStatus !== order.status) {
            message.error('Không thể cập nhật trạng thái của đơn hàng đã hoàn tất hoặc bị hủy.');
            return;
        }

        setIsUpdating(true);
        await onUpdateStatus(order.id, newStatus);
        setIsUpdating(false);
    };

    if (!order) return null;
    
    // Logic hiển thị Steps
    const statusSteps = [
        { title: 'Chờ xử lý', status: 'pending', icon: <ClockCircleOutlined /> },
        { title: 'Đang giao', status: 'shipped', icon: <SyncOutlined /> },
        { title: 'Đã giao', status: 'delivered', icon: <CheckCircleOutlined /> },
        { title: 'Đã hủy', status: 'cancelled', icon: <CloseCircleOutlined /> },
    ];

    const currentStepIndex = statusSteps.findIndex(step => step.status === order.status);
    // Nếu là 'cancelled', coi như đã hoàn tất bước cuối cùng
    const currentStep = order.status === 'cancelled' ? statusSteps.length - 1 : currentStepIndex;


    return (
        <Modal
            title={`Chi Tiết Đơn Hàng #${order.id.substring(0, 8)}`}
            open={!!order}
            onCancel={onClose}
            footer={[
                <Button key="back" onClick={onClose}>
                    Đóng
                </Button>,
                <Button 
                    key="submit" 
                    type="primary" 
                    onClick={handleUpdate} 
                    loading={isUpdating}
                    disabled={newStatus === order.status || order.status === 'delivered' || order.status === 'cancelled'}
                    style={{ backgroundColor: (newStatus === order.status || order.status === 'delivered' || order.status === 'cancelled') ? undefined : '#FF6F00' }}
                >
                    Cập Nhật Trạng Thái
                </Button>,
            ]}
            width={800}
        >
           
            
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
                <Col span={12}>
                    <Title level={5}>Thông Tin Khách Hàng</Title>
                    <Text>Tên: **{order.customerName}**</Text><br />
                    <Text>SĐT: {order.phone}</Text><br />
                    <Text>Địa chỉ: *{order.address}*</Text>
                </Col>
                <Col span={12}>
                    <Title level={5}>Thông Tin Thanh Toán</Title>
                    <Text>Tổng tiền: **{order.totalPrice.toLocaleString('vi-VN')} đ**</Text><br />
                    <Text>Phương thức: {paymentMethodMap[order.paymentMethod]}</Text><br />
                    <Text>Thanh toán: <Tag color={order.isPaid ? 'green' : 'red'}>{order.isPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}</Tag></Text>
                </Col>
            </Row>

            <Title level={5} style={{ marginTop: 20 }}>Cập Nhật Trạng Thái</Title>
            <Space>
                <Text>Chuyển sang:</Text>
                <Select 
                    value={newStatus} 
                    style={{ width: 200 }} 
                    onChange={value => setNewStatus(value as Order['status'])}
                >
                    <Option 
                        value="pending" 
                        // Chỉ cho phép chuyển về pending khi trạng thái hiện tại là pending
                        disabled={order.status !== 'pending'}
                    >
                        Chờ xử lý (Pending)
                    </Option>
                    <Option 
                        value="shipped" 
                        // Chỉ cho phép chuyển sang shipped từ pending
                        disabled={order.status !== 'pending'}
                    >
                        Đang giao (Shipped)
                    </Option>
                    <Option 
                        value="delivered" 
                        // Chỉ cho phép chuyển sang delivered từ shipped
                        disabled={order.status !== 'shipped'}>
                        Đã giao (Delivered)
                    </Option>
                    <Option 
                        value="cancelled" 
                        // Cho phép hủy bất cứ lúc nào (trừ khi đã delivered/cancelled)
                        disabled={order.status === 'delivered' || order.status === 'cancelled'}
                    >
                        Hủy đơn hàng (Cancelled)
                    </Option>
                </Select>
            </Space>

            <Title level={5} style={{ marginTop: 30, marginBottom: 15 }}>Sản Phẩm Đã Đặt ({order.items.length})</Title>
            <div style={{ maxHeight: 300, overflowY: 'auto', border: '1px solid #f0f0f0', borderRadius: 8, padding: 10 }}>
                {order.items.map((item, index) => (
                    <Row key={index} style={{ padding: '8px 0', borderBottom: index < order.items.length - 1 ? '1px dotted #e8e8e8' : 'none' }} align="middle">
                        <Col span={4}>
                            <img src={item.image || 'https://via.placeholder.com/50'} alt={item.name} style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 4 }} />
                        </Col>
                        <Col span={10}>
                            <Text strong>{item.name}</Text><br />
                            <Text type="secondary" style={{ fontSize: 12 }}>ID: {item.id}</Text>
                        </Col>
                        <Col span={5}>
                            <Text>{item.quantity} x {item.price.toLocaleString('vi-VN')} đ</Text>
                        </Col>
                        <Col span={5} style={{ textAlign: 'right' }}>
                            <Text strong>{(item.quantity * item.price).toLocaleString('vi-VN')} đ</Text>
                        </Col>
                    </Row>
                ))}
            </div>
        </Modal>
    );
};


// --- 3. COMPONENT QUẢN LÝ ĐƠN HÀNG CHÍNH ---

const customStyles = {
    tableHeader: {
        padding: '12px 0',
        borderBottom: '1px solid #f0f0f0',
        marginBottom: 16,
        color: '#555',
        display: 'flex' as const,
        alignItems: 'middle',
    },
    tableRow: {
        padding: '12px 0',
        borderBottom: '1px dotted #f0f0f0',
        alignItems: 'middle',
        display: 'flex' as const,
    },
    emptyTable: {
        textAlign: 'center' as const,
        padding: 50,
        color: '#999',
    },
};

const OrderManagement: React.FC = () => {
    const { db, isAuthReady } = useFirebase();
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

    // 1. Tải Danh Sách Đơn Hàng (onSnapshot)
    useEffect(() => {
        if (!isAuthReady || !db) {
            if (!isAuthReady) setLoading(true); 
            return;
        }

        setLoading(true);
        const ordersCollectionRef = collection(db as Firestore, `orders`);
        const q = query(ordersCollectionRef);

        const unsubscribe = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
            const ordersData: Order[] = [];
            snapshot.forEach((doc: DocumentSnapshot<DocumentData>) => {
                const data = doc.data() as DocumentData;
                
                // Chuẩn hóa dữ liệu từ Firestore
                ordersData.push({
                    id: doc.id,
                    customerName: data.customerName || 'Khách hàng ẩn danh',
                    userId: data.userId || 'N/A',
                    phone: data.phone || 'N/A',
                    address: data.address || 'N/A',
                    totalPrice: data.totalPrice || 0,
                    status: data.status || 'pending',
                    paymentMethod: data.paymentMethod || 'cod',
                    isPaid: data.isPaid || false,
                    // Dùng date nếu có, không thì dùng createdAt (hoặc Timestamp.now() nếu cả hai đều thiếu)
                    date: data.date || data.createdAt || Timestamp.now(), 
                    items: data.items || [],
                } as Order);
            });
            setOrders(ordersData.sort((a, b) => b.date.toMillis() - a.date.toMillis())); // Sắp xếp đơn hàng mới nhất lên đầu
            setLoading(false);
        }, (error: unknown) => { 
            console.error("Lỗi khi tải dữ liệu đơn hàng:", error);
            setLoading(false);
            message.error('Không thể tải dữ liệu đơn hàng.');
        });

        return () => unsubscribe();
    }, [db, isAuthReady]);

    // 2. Cập Nhật Trạng Thái Đơn Hàng (updateDoc)
    const handleUpdateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
        if (!db) {
            message.error("Kết nối database chưa sẵn sàng.");
            return;
        }

        try {
            const orderDocRef = doc(db, `orders`, orderId);
            await updateDoc(orderDocRef, {
                status: newStatus,
                updatedAt: Timestamp.now(), // Thêm trường updatedAt
            });

            message.success(`Đã cập nhật đơn hàng #${orderId.substring(0, 8)} sang trạng thái: **${newStatus}**`);
            // Đóng modal sau khi cập nhật thành công
            setSelectedOrder(null); 
        } catch (error) {
            console.error("Lỗi khi cập nhật trạng thái đơn hàng:", error);
            message.error('Lỗi khi cập nhật trạng thái đơn hàng.');
        }
    };

    // Hàm mở modal chi tiết
    const handleViewDetails = (order: Order) => {
        setSelectedOrder(order);
    };

    // Hàm render danh sách đơn hàng
    const renderOrderList = () => {
        if (loading) {
            return (
                <div style={customStyles.emptyTable}>
                    <Spin size="large" tip="Đang tải danh sách đơn hàng..." />
                </div>
            );
        }
        
        if (orders.length === 0) {
            return (
                <div style={customStyles.emptyTable}>
                    <InboxOutlined style={{ fontSize: 48, color: '#e0e0e0', marginBottom: 16 }} />
                    <Text type="secondary">Chưa có đơn hàng nào</Text>
                </div>
            );
        }

        return (
            <div>
                {orders.map(order => (
                    <Row key={order.id} style={customStyles.tableRow} gutter={8} align="middle">
                        <Col span={4}>
                            <Text strong>#{order.id.substring(0, 8)}...</Text>
                        </Col>
                        <Col span={4}>
                            <Text>{order.customerName}</Text>
                        </Col>
                        <Col span={4}>
                            <Tag color={statusColorMap[order.status]}>
                                {order.status.toUpperCase()}
                            </Tag>
                        </Col>
                        <Col span={4}>
                            <Text strong>{order.totalPrice.toLocaleString('vi-VN')} đ</Text>
                        </Col>
                        <Col span={4}>
                            <Text>{order.date.toDate().toLocaleDateString('vi-VN')}</Text>
                        </Col>
                        <Col span={4}>
                            <Button 
                                icon={<EyeOutlined />} 
                                size="small" 
                                onClick={() => handleViewDetails(order)}
                                title="Xem chi tiết"
                            >
                                Chi Tiết
                            </Button>
                        </Col>
                    </Row>
                ))}
            </div>
        );
    };
    
    // --- MAIN RENDER LOGIC ---

    return (
        <>
            <Card 
                title={<Title level={4} style={{ margin: 0 }}>Quản Lý Đơn Hàng</Title>}
                style={{ borderRadius: 10 }}
            >
                <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                    Theo dõi, cập nhật trạng thái và xử lý đơn hàng.
                </Text>
                
                {/* Header của bảng */}
                <Row style={customStyles.tableHeader} gutter={8} align="middle">
                    <Col span={4}><Text strong>Mã Đơn Hàng</Text></Col>
                    <Col span={4}><Text strong>Khách Hàng</Text></Col>
                    <Col span={4}><Text strong>Trạng Thái</Text></Col>
                    <Col span={4}><Text strong>Tổng Tiền</Text></Col>
                    <Col span={4}><Text strong>Ngày Đặt</Text></Col>
                    <Col span={4}><Text strong>Hành Động</Text></Col>
                </Row>

                {renderOrderList()}
            </Card>

            <OrderDetailModal
                order={selectedOrder}
                onClose={() => setSelectedOrder(null)}
                onUpdateStatus={handleUpdateOrderStatus}
            />
        </>
    );
};

export default OrderManagement;